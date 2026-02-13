import * as vscode from "vscode";
import { describe, expect, it, vi } from "vitest";
import { QueryRunner } from "../../src/query/queryRunner";

function mockEditor(text: string) {
  return {
    document: {
      uri: vscode.Uri.file("/tmp/query.aql"),
      languageId: "aql",
      getText: () => text
    },
    selection: {
      isEmpty: true
    }
  } as unknown as vscode.TextEditor;
}

describe("QueryRunner", () => {
  it("runs simple query", async () => {
    (vscode.workspace as unknown as { __setConfiguration(key: string, value: unknown): void }).__setConfiguration(
      "queryTimeout",
      30000
    );
    (vscode.workspace as unknown as { __setConfiguration(key: string, value: unknown): void }).__setConfiguration(
      "maxResults",
      1000
    );

    const history = { add: vi.fn() };
    const runner = new QueryRunner(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      {
        query: async () => ({
          query: "RETURN 1",
          rows: [1],
          count: 1,
          stats: { executionTimeMs: 5 }
        })
      } as never,
      { load: async () => ({}) } as never,
      history as never
    );

    const result = await runner.runDocument(mockEditor("RETURN 1"));
    expect(result.rows).toEqual([1]);
    expect(history.add).toHaveBeenCalledOnce();
  });

  it("loads bind parameters", async () => {
    const runner = new QueryRunner(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      {
        query: async (_a: unknown, _b: unknown, _c: unknown, bindVars: Record<string, unknown>) => ({
          query: "RETURN @value",
          rows: [bindVars.value],
          count: 1,
          stats: { executionTimeMs: 5 }
        })
      } as never,
      { load: async () => ({ value: 42 }) } as never,
      { add: async () => undefined } as never
    );

    const result = await runner.runDocument(mockEditor("RETURN @value"));
    expect(result.rows).toEqual([42]);
  });

  it("surfaces query errors", async () => {
    const runner = new QueryRunner(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      {
        query: async () => {
          throw new Error("timeout");
        }
      } as never,
      { load: async () => ({}) } as never,
      { add: async () => undefined } as never
    );

    await expect(runner.runDocument(mockEditor("FOR d IN users RETURN d"))).rejects.toThrow("timeout");
  });
});
