import { describe, expect, it } from "vitest";
import { QueryHistoryService } from "../../src/query/queryHistory";

class Memento {
  private map = new Map<string, unknown>();
  get<T>(key: string, fallback?: T): T {
    return (this.map.has(key) ? this.map.get(key) : fallback) as T;
  }
  async update(key: string, value: unknown): Promise<void> {
    this.map.set(key, value);
  }
}

describe("QueryHistoryService", () => {
  it("adds entries", async () => {
    const service = new QueryHistoryService(new Memento() as never);
    await service.add({ query: "RETURN 1", timestamp: 1, executionTimeMs: 5, resultCount: 1 });
    const all = await service.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].query).toBe("RETURN 1");
  });

  it("limits history to 50 entries", async () => {
    const service = new QueryHistoryService(new Memento() as never);
    for (let i = 0; i < 60; i += 1) {
      await service.add({ query: `RETURN ${i}`, timestamp: i, executionTimeMs: 1, resultCount: 1 });
    }
    const all = await service.getAll();
    expect(all).toHaveLength(50);
  });

  it("searches and clears", async () => {
    const service = new QueryHistoryService(new Memento() as never);
    await service.add({ query: "FOR d IN users RETURN d", timestamp: 1, executionTimeMs: 1, resultCount: 10 });
    await service.add({ query: "RETURN 1", timestamp: 2, executionTimeMs: 1, resultCount: 1 });

    const hits = await service.search("users");
    expect(hits).toHaveLength(1);

    await service.clear();
    expect(await service.getAll()).toHaveLength(0);
  });
});
