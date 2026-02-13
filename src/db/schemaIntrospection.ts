import type { ArangoClient, CollectionInfo } from "../types";

interface CacheValue<T> {
  timestamp: number;
  value: T;
}

export class SchemaIntrospectionService {
  private readonly client: ArangoClient;
  private readonly ttlMs: number;
  private readonly collectionsCache = new Map<string, CacheValue<CollectionInfo[]>>();
  private readonly attributesCache = new Map<string, CacheValue<string[]>>();

  constructor(client: ArangoClient, ttlMs = 60_000) {
    this.client = client;
    this.ttlMs = ttlMs;
  }

  async getCollections(connectionId: string, database: string): Promise<CollectionInfo[]> {
    const key = `${connectionId}:${database}`;
    const cached = this.getValid(this.collectionsCache, key);
    if (cached) {
      return cached;
    }

    const collections = await this.client.listCollections(connectionId, database);
    this.collectionsCache.set(key, { timestamp: Date.now(), value: collections });
    return collections;
  }

  async getCollectionAttributes(connectionId: string, database: string, collection: string): Promise<string[]> {
    const key = `${connectionId}:${database}:${collection}`;
    const cached = this.getValid(this.attributesCache, key);
    if (cached) {
      return cached;
    }

    const docs = await this.client.sampleDocuments(connectionId, database, collection, 10);
    const attrCounts = new Map<string, number>();

    for (const doc of docs) {
      for (const keyName of Object.keys(doc)) {
        attrCounts.set(keyName, (attrCounts.get(keyName) ?? 0) + 1);
      }
    }

    const threshold = docs.length === 0 ? 0 : Math.ceil(docs.length / 2);
    const commonAttributes = [...attrCounts.entries()]
      .filter(([, count]) => count >= threshold)
      .map(([keyName]) => keyName)
      .sort();

    this.attributesCache.set(key, { timestamp: Date.now(), value: commonAttributes });
    return commonAttributes;
  }

  async getIndexes(connectionId: string, database: string, collection: string): Promise<unknown> {
    return this.client.getCollectionIndexes(connectionId, database, collection);
  }

  async getCollectionProperties(connectionId: string, database: string, collection: string): Promise<unknown> {
    return this.client.getCollectionProperties(connectionId, database, collection);
  }

  invalidate(connectionId?: string): void {
    if (!connectionId) {
      this.collectionsCache.clear();
      this.attributesCache.clear();
      return;
    }

    for (const key of this.collectionsCache.keys()) {
      if (key.startsWith(`${connectionId}:`)) {
        this.collectionsCache.delete(key);
      }
    }

    for (const key of this.attributesCache.keys()) {
      if (key.startsWith(`${connectionId}:`)) {
        this.attributesCache.delete(key);
      }
    }
  }

  private getValid<T>(cache: Map<string, CacheValue<T>>, key: string): T | undefined {
    const value = cache.get(key);
    if (!value) {
      return undefined;
    }

    if (Date.now() - value.timestamp > this.ttlMs) {
      cache.delete(key);
      return undefined;
    }

    return value.value;
  }
}
