import { Database } from "arangojs";
import type {
  ArangoClient,
  CollectionInfo,
  ConnectionWithPassword,
  ExplainResult,
  QueryExecutionResult,
} from "../types";

interface ConnectionResolver {
  (connectionId: string): Promise<ConnectionWithPassword | undefined>;
}

interface CacheRecord {
  base: Database;
  databases: Map<string, Database>;
  credentials: {
    url: string;
    username: string;
    password: string;
  };
}

function mapCollectionType(
  type: number,
  isSystem: boolean,
): CollectionInfo["type"] {
  if (isSystem) {
    return "system";
  }

  return type === 3 ? "edge" : "document";
}

export class ArangoClientPool implements ArangoClient {
  private readonly resolveConnection: ConnectionResolver;
  private readonly cache = new Map<string, CacheRecord>();

  constructor(resolveConnection: ConnectionResolver) {
    this.resolveConnection = resolveConnection;
  }

  async ping(connectionId: string): Promise<boolean> {
    const baseDb = await this.getBaseDatabase(connectionId);
    await baseDb.version();
    return true;
  }

  async listDatabases(connectionId: string): Promise<string[]> {
    const baseDb = await this.getBaseDatabase(connectionId);
    return baseDb.listDatabases();
  }

  async listCollections(
    connectionId: string,
    database: string,
  ): Promise<CollectionInfo[]> {
    const db = await this.getDatabase(connectionId, database);
    const collections = await db.listCollections();

    const typed = await Promise.all(
      collections.map(async (collection) => {
        const info = db.collection(collection.name);
        let count: number | undefined;
        try {
          const countResponse = await info.count();
          count = countResponse.count;
        } catch {
          count = undefined;
        }

        return {
          name: collection.name,
          type: mapCollectionType(collection.type, collection.isSystem),
          isSystem: collection.isSystem,
          count,
        } satisfies CollectionInfo;
      }),
    );

    return typed.sort((a, b) => a.name.localeCompare(b.name));
  }

  async sampleDocuments(
    connectionId: string,
    database: string,
    collection: string,
    limit = 10,
  ): Promise<Record<string, unknown>[]> {
    const db = await this.getDatabase(connectionId, database);
    const cursor = await db.query(
      `FOR doc IN @@collection LIMIT @limit RETURN doc`,
      {
        "@collection": collection,
        limit,
      },
    );
    return (await cursor.all()) as Record<string, unknown>[];
  }

  async query(
    connectionId: string,
    database: string,
    query: string,
    bindVars: Record<string, unknown>,
    options: { timeout: number; maxResults: number },
  ): Promise<QueryExecutionResult> {
    const db = await this.getDatabase(connectionId, database);
    const maxRuntime = Math.max(0.001, options.timeout / 1000);
    const cursor = await db.query(query, bindVars, { maxRuntime });
    const allRows = (await cursor.all()) as unknown[];
    const rows = allRows.slice(0, options.maxResults);
    const extra = (cursor as { extra?: { stats?: Record<string, number> } })
      .extra;
    const stats = extra?.stats ?? {};

    return {
      query,
      rows,
      count: rows.length,
      bindVars,
      stats: {
        executionTimeMs: Math.round((stats.executionTime ?? 0) * 1000),
        scannedFull: stats.scannedFull,
        scannedIndex: stats.scannedIndex,
        filtered: stats.filtered,
        writesExecuted: stats.writesExecuted,
        writesIgnored: stats.writesIgnored,
        peakMemoryUsage: stats.peakMemoryUsage,
      },
      extra,
    };
  }

  async explain(
    connectionId: string,
    database: string,
    query: string,
    bindVars: Record<string, unknown>,
  ): Promise<ExplainResult> {
    const db = await this.getDatabase(connectionId, database);
    const plan = await db.explain(query, bindVars);
    return { plan };
  }

  async parse(
    connectionId: string,
    database: string,
    query: string,
  ): Promise<
    | { ok: true }
    | { ok: false; message: string; line?: number; column?: number }
  > {
    const db = await this.getDatabase(connectionId, database);
    try {
      await db.route("/_api/query").post({ query });
      return { ok: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to parse query";
      const lineMatch = /line (\d+)/i.exec(message);
      const columnMatch = /column (\d+)/i.exec(message);

      return {
        ok: false,
        message,
        line: lineMatch ? Number(lineMatch[1]) : undefined,
        column: columnMatch ? Number(columnMatch[1]) : undefined,
      };
    }
  }

  async getCollectionIndexes(
    connectionId: string,
    database: string,
    collection: string,
  ): Promise<unknown> {
    const db = await this.getDatabase(connectionId, database);
    return db.collection(collection).indexes();
  }

  async getCollectionProperties(
    connectionId: string,
    database: string,
    collection: string,
  ): Promise<unknown> {
    const db = await this.getDatabase(connectionId, database);
    return db.collection(collection).properties();
  }

  async insertDocument(
    connectionId: string,
    database: string,
    collection: string,
    document: Record<string, unknown>,
  ): Promise<unknown> {
    const db = await this.getDatabase(connectionId, database);
    return db.collection(collection).save(document);
  }

  async truncateCollection(
    connectionId: string,
    database: string,
    collection: string,
  ): Promise<void> {
    const db = await this.getDatabase(connectionId, database);
    await db.collection(collection).truncate();
  }

  async dropCollection(
    connectionId: string,
    database: string,
    collection: string,
  ): Promise<void> {
    const db = await this.getDatabase(connectionId, database);
    await db.collection(collection).drop();
  }

  private async getBaseDatabase(connectionId: string): Promise<Database> {
    const cached = this.cache.get(connectionId);
    if (cached) {
      return cached.base;
    }

    const connection = await this.resolveConnection(connectionId);
    if (!connection) {
      throw new Error("Connection is not available.");
    }

    const base = new Database({
      url: connection.url,
      databaseName: connection.database,
      auth: {
        username: connection.username,
        password: connection.password,
      },
    });

    this.cache.set(connectionId, {
      base,
      databases: new Map<string, Database>(),
      credentials: {
        url: connection.url,
        username: connection.username,
        password: connection.password,
      },
    });

    return base;
  }

  private async getDatabase(
    connectionId: string,
    database: string,
  ): Promise<Database> {
    const cached = this.cache.get(connectionId);
    if (cached?.databases.has(database)) {
      return cached.databases.get(database)!;
    }

    await this.getBaseDatabase(connectionId);
    const target = this.cache.get(connectionId);
    if (!target) {
      throw new Error("Connection cache unexpectedly missing.");
    }
    const instance = new Database({
      url: target.credentials.url,
      databaseName: database,
      auth: {
        username: target.credentials.username,
        password: target.credentials.password,
      },
    });
    target.databases.set(database, instance);

    return instance;
  }
}
