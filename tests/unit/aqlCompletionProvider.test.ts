import * as vscode from "vscode";
import { describe, expect, it } from "vitest";
import { AqlCompletionProvider } from "../../src/editor/aqlCompletionProvider";

function mockDocument(text: string) {
  const lines = text.split(/\r?\n/);
  return {
    uri: vscode.Uri.file("/tmp/query.aql"),
    lineAt: (line: number) => ({ text: lines[line] ?? "" }),
    getText: () => text,
  } as unknown as vscode.TextDocument;
}

describe("AqlCompletionProvider", () => {
  it("suggests collections after IN", async () => {
    const provider = new AqlCompletionProvider(
      {
        getActiveConnection: async () => ({ id: "c1", database: "_system" }),
      } as never,
      {
        getCollections: async () => [
          { name: "users", type: "document", isSystem: false },
        ],
        getCollectionAttributes: async () => [],
      } as never,
      async () => ({}),
    );

    const items = await provider.provideCompletionItems(
      mockDocument("FOR doc IN "),
      new vscode.Position(0, 11),
    );
    expect(items.some((item) => item.label === "users")).toBe(true);
  });

  it("suggests attributes after variable dot", async () => {
    const provider = new AqlCompletionProvider(
      {
        getActiveConnection: async () => ({ id: "c1", database: "_system" }),
      } as never,
      {
        getCollections: async () => [],
        getCollectionAttributes: async () => ["name", "age"],
      } as never,
      async () => ({}),
    );

    const text = "FOR doc IN users\nFILTER doc.";
    const items = await provider.provideCompletionItems(
      mockDocument(text),
      new vscode.Position(1, 11),
    );
    expect(items.some((item) => item.label === "name")).toBe(true);
  });

  it("suggests keywords by prefix", async () => {
    const provider = new AqlCompletionProvider(
      { getActiveConnection: async () => undefined } as never,
      {
        getCollections: async () => [],
        getCollectionAttributes: async () => [],
      } as never,
      async () => ({}),
    );

    const items = await provider.provideCompletionItems(
      mockDocument("RE"),
      new vscode.Position(0, 2),
    );
    const labels = items.map((item) => String(item.label));
    expect(labels).toContain("RETURN");
    expect(labels).toContain("REPLACE");
    expect(labels).toContain("REMOVE");
  });

  it("does not suggest inside comments or strings", async () => {
    const provider = new AqlCompletionProvider(
      { getActiveConnection: async () => undefined } as never,
      {
        getCollections: async () => [],
        getCollectionAttributes: async () => [],
      } as never,
      async () => ({}),
    );

    const commentItems = await provider.provideCompletionItems(
      mockDocument("// RET"),
      new vscode.Position(0, 6),
    );
    const stringItems = await provider.provideCompletionItems(
      mockDocument("'RET"),
      new vscode.Position(0, 4),
    );

    expect(commentItems).toHaveLength(0);
    expect(stringItems).toHaveLength(0);
  });

  it("suggests bind params after @", async () => {
    const provider = new AqlCompletionProvider(
      { getActiveConnection: async () => undefined } as never,
      {
        getCollections: async () => [],
        getCollectionAttributes: async () => [],
      } as never,
      async () => ({ userId: 1, collection: "users" }),
    );

    const items = await provider.provideCompletionItems(
      mockDocument("@"),
      new vscode.Position(0, 1),
    );
    const labels = items.map((item) => String(item.label));
    expect(labels).toContain("userId");
    expect(labels).toContain("collection");
  });
});
