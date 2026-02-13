import type * as vscode from "vscode";

export interface ConnectionInput {
  name: string;
  url: string;
  database: string;
  username: string;
  password: string;
}

export interface StoredConnection {
  id: string;
  name: string;
  url: string;
  database: string;
  username: string;
  online?: boolean;
  lastConnectedAt?: number;
}

export interface ConnectionWithPassword extends StoredConnection {
  password: string;
}

export interface QueryExecutionStats {
  executionTimeMs: number;
  scannedFull?: number;
  scannedIndex?: number;
  filtered?: number;
  writesExecuted?: number;
  writesIgnored?: number;
  peakMemoryUsage?: number;
}

export interface QueryExecutionResult {
  query: string;
  rows: unknown[];
  count: number;
  stats: QueryExecutionStats;
  bindVars?: Record<string, unknown>;
  extra?: Record<string, unknown>;
}

export interface QueryHistoryEntry {
  id: string;
  query: string;
  timestamp: number;
  executionTimeMs: number;
  resultCount: number;
  connectionId?: string;
  database?: string;
}

export interface CollectionInfo {
  name: string;
  type: "document" | "edge" | "system";
  count?: number;
  isSystem: boolean;
}

export interface DatabaseInfo {
  name: string;
}

export interface ExplainResult {
  plan: unknown;
  warnings?: unknown[];
  stats?: Record<string, unknown>;
}

export interface ArangoClient {
  ping(connectionId: string): Promise<boolean>;
  listDatabases(connectionId: string): Promise<string[]>;
  listCollections(connectionId: string, database: string): Promise<CollectionInfo[]>;
  sampleDocuments(connectionId: string, database: string, collection: string, limit?: number): Promise<Record<string, unknown>[]>;
  query(
    connectionId: string,
    database: string,
    query: string,
    bindVars: Record<string, unknown>,
    options: { timeout: number; maxResults: number }
  ): Promise<QueryExecutionResult>;
  explain(connectionId: string, database: string, query: string, bindVars: Record<string, unknown>): Promise<ExplainResult>;
  parse(connectionId: string, database: string, query: string): Promise<{ ok: true } | { ok: false; message: string; line?: number; column?: number }>;
  getCollectionIndexes(connectionId: string, database: string, collection: string): Promise<unknown>;
  getCollectionProperties(connectionId: string, database: string, collection: string): Promise<unknown>;
  insertDocument(connectionId: string, database: string, collection: string, document: Record<string, unknown>): Promise<unknown>;
  truncateCollection(connectionId: string, database: string, collection: string): Promise<void>;
  dropCollection(connectionId: string, database: string, collection: string): Promise<void>;
}

export interface ExtensionContextLike {
  globalState: vscode.Memento;
  secrets: vscode.SecretStorage;
}
