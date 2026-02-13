import { describe, expect, it, vi } from "vitest";
import { SchemaIntrospectionService } from "../../src/db/schemaIntrospection";

describe("SchemaIntrospectionService", () => {
  it("fetches collections", async () => {
    const client = {
      listCollections: vi.fn().mockResolvedValue([{ name: "users", type: "document", isSystem: false }])
    };
    const service = new SchemaIntrospectionService(client as never, 60_000);
    const collections = await service.getCollections("c1", "_system");
    expect(collections).toHaveLength(1);
    expect(client.listCollections).toHaveBeenCalledOnce();
  });

  it("infers common attributes", async () => {
    const service = new SchemaIntrospectionService(
      {
        listCollections: async () => [],
        sampleDocuments: async () => [
          { _key: "1", name: "A", age: 10 },
          { _key: "2", name: "B", age: 11 },
          { _key: "3", name: "C" }
        ]
      } as never,
      60_000
    );

    const attrs = await service.getCollectionAttributes("c1", "_system", "users");
    expect(attrs).toContain("name");
    expect(attrs).toContain("_key");
  });

  it("handles empty collections", async () => {
    const service = new SchemaIntrospectionService(
      {
        listCollections: async () => [],
        sampleDocuments: async () => []
      } as never,
      60_000
    );

    const attrs = await service.getCollectionAttributes("c1", "_system", "empty");
    expect(attrs).toEqual([]);
  });
});
