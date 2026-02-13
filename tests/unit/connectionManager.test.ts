import { describe, expect, it } from "vitest";
import { ConnectionManager } from "../../src/connectionManager";

class MemoryMemento {
  private map = new Map<string, unknown>();
  get<T>(key: string, fallback?: T): T {
    return (this.map.has(key) ? this.map.get(key) : fallback) as T;
  }
  async update(key: string, value: unknown): Promise<void> {
    this.map.set(key, value);
  }
}

class MemorySecrets {
  private map = new Map<string, string>();
  async store(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async get(key: string): Promise<string | undefined> {
    return this.map.get(key);
  }
  async delete(key: string): Promise<void> {
    this.map.delete(key);
  }
}

function makeManager(): ConnectionManager {
  const globalState = new MemoryMemento();
  const secrets = new MemorySecrets();
  return new ConnectionManager(
    { globalState, secrets } as never,
    async (connection) => {
      if (connection.password === "bad") {
        throw new Error("auth failed");
      }
      return true;
    }
  );
}

describe("ConnectionManager", () => {
  it("adds and stores connections", async () => {
    const manager = makeManager();
    const conn = await manager.addConnection({
      name: "Local",
      url: "http://localhost:8529",
      database: "_system",
      username: "root",
      password: "secret"
    });

    const all = await manager.getConnections();
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe("Local");
    expect((await manager.getConnectionWithPassword(conn.id))?.password).toBe("secret");
  });

  it("deduplicates names", async () => {
    const manager = makeManager();
    await manager.addConnection({
      name: "Local",
      url: "http://localhost:8529",
      database: "_system",
      username: "root",
      password: "a"
    });

    const second = await manager.addConnection({
      name: "Local",
      url: "http://localhost:8529",
      database: "_system",
      username: "root",
      password: "b"
    });

    expect(second.name).toBe("Local (2)");
  });

  it("edits and removes connections", async () => {
    const manager = makeManager();
    const conn = await manager.addConnection({
      name: "Local",
      url: "http://localhost:8529",
      database: "_system",
      username: "root",
      password: "secret"
    });

    await manager.editConnection(conn.id, { database: "analytics", password: "new" });
    const updated = await manager.getConnectionWithPassword(conn.id);
    expect(updated?.database).toBe("analytics");
    expect(updated?.password).toBe("new");

    await manager.removeConnection(conn.id);
    expect(await manager.getConnectionById(conn.id)).toBeUndefined();
  });

  it("tests connection and surfaces errors", async () => {
    const manager = makeManager();
    const good = await manager.addConnection({
      name: "Good",
      url: "http://localhost:8529",
      database: "_system",
      username: "root",
      password: "good"
    });

    const bad = await manager.addConnection({
      name: "Bad",
      url: "http://localhost:8529",
      database: "_system",
      username: "root",
      password: "bad"
    });

    const goodResult = await manager.testConnection(good.id);
    const badResult = await manager.testConnection(bad.id);

    expect(goodResult.ok).toBe(true);
    expect(badResult.ok).toBe(false);
    expect(badResult.message).toContain("auth failed");
  });
});
