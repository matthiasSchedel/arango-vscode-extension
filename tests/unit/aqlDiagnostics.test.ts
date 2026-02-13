import * as vscode from "vscode";
import { describe, expect, it } from "vitest";
import { AqlDiagnostics } from "../../src/editor/aqlDiagnostics";

function mockDocument(text: string) {
  return {
    uri: vscode.Uri.file("/tmp/query.aql"),
    languageId: "aql",
    getText: () => text,
    positionAt: (offset: number) => new vscode.Position(0, offset)
  } as unknown as vscode.TextDocument;
}

describe("AqlDiagnostics", () => {
  it("returns no diagnostics for valid query", async () => {
    const diagnostics = new AqlDiagnostics(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      { parse: async () => ({ ok: true }) } as never,
      async () => ({})
    );

    await diagnostics.validateDocument(mockDocument("FOR d IN users RETURN d"));
    const collection = (diagnostics as unknown as { diagnostics: { get(uri: vscode.Uri): vscode.Diagnostic[] } }).diagnostics;
    expect(collection.get(vscode.Uri.file("/tmp/query.aql"))).toHaveLength(0);
  });

  it("reports parse errors", async () => {
    const diagnostics = new AqlDiagnostics(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      { parse: async () => ({ ok: false, message: "syntax error", line: 1, column: 5 }) } as never,
      async () => ({})
    );

    await diagnostics.validateDocument(mockDocument("FOR x IN"));
    const collection = (diagnostics as unknown as { diagnostics: { get(uri: vscode.Uri): vscode.Diagnostic[] } }).diagnostics;
    const entries = collection.get(vscode.Uri.file("/tmp/query.aql"));
    expect(entries.some((entry) => entry.message.includes("syntax error"))).toBe(true);
  });

  it("warns about missing bind params", async () => {
    const diagnostics = new AqlDiagnostics(
      { getActiveConnection: async () => ({ id: "c1", database: "_system" }) } as never,
      { parse: async () => ({ ok: true }) } as never,
      async () => ({})
    );

    await diagnostics.validateDocument(mockDocument("FOR d IN users FILTER d.id == @id RETURN d"));
    const collection = (diagnostics as unknown as { diagnostics: { get(uri: vscode.Uri): vscode.Diagnostic[] } }).diagnostics;
    const entries = collection.get(vscode.Uri.file("/tmp/query.aql"));
    expect(entries.some((entry) => entry.message.includes("Bind parameter @id"))).toBe(true);
  });
});
