import * as vscode from "vscode";
import { ConnectionManager } from "../connectionManager";

export class AqlDefinitionProvider implements vscode.DefinitionProvider {
  constructor(private readonly connectionManager: ConnectionManager) {}

  async provideDefinition(
    document: vscode.TextDocument,
    position: vscode.Position
  ): Promise<vscode.Definition | undefined> {
    const wordRange = document.getWordRangeAtPosition(position, /[A-Za-z_][A-Za-z0-9_]*/);
    if (!wordRange) {
      return undefined;
    }

    const token = document.getText(wordRange);
    const lines = document.getText().split(/\r?\n/);

    for (let lineNumber = 0; lineNumber < lines.length; lineNumber += 1) {
      const letRegex = new RegExp(`\\bLET\\s+${token}\\b`, "i");
      if (letRegex.test(lines[lineNumber])) {
        const startChar = lines[lineNumber].search(new RegExp(`\\b${token}\\b`));
        return new vscode.Location(document.uri, new vscode.Position(lineNumber, Math.max(0, startChar)));
      }
    }

    const connection = await this.connectionManager.getActiveConnection();
    if (!connection) {
      return undefined;
    }

    for (let lineNumber = 0; lineNumber < lines.length; lineNumber += 1) {
      const regex = new RegExp(`\\bIN\\s+${token}\\b`, "i");
      if (regex.test(lines[lineNumber])) {
        const startChar = lines[lineNumber].search(new RegExp(`\\b${token}\\b`));
        return new vscode.Location(document.uri, new vscode.Position(lineNumber, Math.max(0, startChar)));
      }
    }

    return undefined;
  }
}
