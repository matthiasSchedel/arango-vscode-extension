import * as vscode from "vscode";
import { describe, expect, it } from "vitest";
import { AqlHoverProvider } from "../../src/editor/aqlHoverProvider";

function documentForToken(token: string) {
  return {
    uri: vscode.Uri.file("/tmp/query.aql"),
    getText: (range?: vscode.Range) => {
      if (!range) {
        return token;
      }
      return token.slice(range.start.character, range.end.character);
    },
    getWordRangeAtPosition: () => new vscode.Range(0, 0, 0, token.length)
  } as unknown as vscode.TextDocument;
}

describe("AqlHoverProvider", () => {
  it("shows function hover", async () => {
    const provider = new AqlHoverProvider(
      { getActiveConnection: async () => undefined } as never,
      { getCollections: async () => [] } as never,
      async () => ({})
    );

    const hover = await provider.provideHover(documentForToken("LENGTH"), new vscode.Position(0, 1));
    expect(hover?.contents.value).toContain("LENGTH(value)");
  });

  it("shows collection hover", async () => {
    const provider = new AqlHoverProvider(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      {
        getCollections: async () => [{ name: "users", type: "document", count: 10, isSystem: false }]
      } as never,
      async () => ({})
    );

    const hover = await provider.provideHover(documentForToken("users"), new vscode.Position(0, 1));
    expect(hover?.contents.value).toContain("Collection **users**");
  });

  it("shows bind parameter values", async () => {
    const provider = new AqlHoverProvider(
      { getActiveConnection: async () => undefined } as never,
      { getCollections: async () => [] } as never,
      async () => ({ userId: 123 })
    );

    const hover = await provider.provideHover(documentForToken("@userId"), new vscode.Position(0, 1));
    expect(hover?.contents.value).toContain("123");
  });

  it("returns nothing for unknown token", async () => {
    const provider = new AqlHoverProvider(
      { getActiveConnection: async () => undefined } as never,
      { getCollections: async () => [] } as never,
      async () => ({})
    );

    const hover = await provider.provideHover(documentForToken("somethingElse"), new vscode.Position(0, 1));
    expect(hover).toBeUndefined();
  });
});
