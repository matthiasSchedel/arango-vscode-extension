import * as vscode from "vscode";
import { ConnectionManager } from "../connectionManager";
import { SchemaIntrospectionService } from "../db/schemaIntrospection";
import { AQL_FUNCTION_MAP } from "../utils/aqlFunctions";
import { KEYWORD_HOVERS } from "../utils/aqlKeywords";

export type BindParamsLoader = (aqlDocumentUri: vscode.Uri) => Promise<Record<string, unknown>>;

function inferLetVariableType(text: string, variable: string): string | undefined {
  const regex = new RegExp(`\\bLET\\s+${variable}\\s*=\\s*(.+)$`, "gim");
  const match = regex.exec(text);
  if (!match) {
    return undefined;
  }

  const expression = match[1].trim();
  if (expression.startsWith("[")) {
    return "array";
  }
  if (expression.startsWith("{")) {
    return "object";
  }
  if (/^\d/.test(expression)) {
    return "number";
  }
  if (/^['"`]/.test(expression)) {
    return "string";
  }
  return "unknown";
}

export class AqlHoverProvider implements vscode.HoverProvider {
  constructor(
    private readonly connectionManager: ConnectionManager,
    private readonly schemaService: SchemaIntrospectionService,
    private readonly loadBindParams: BindParamsLoader
  ) {}

  async provideHover(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Hover | undefined> {
    const range = document.getWordRangeAtPosition(position, /@@?[A-Za-z_][A-Za-z0-9_]*/);
    if (!range) {
      return undefined;
    }

    const token = document.getText(range);
    const normalized = token.replace(/^@+/, "").toUpperCase();

    const fn = AQL_FUNCTION_MAP.get(normalized);
    if (fn) {
      return new vscode.Hover(new vscode.MarkdownString(`**${fn.signature}**\n\n${fn.description}`));
    }

    if (KEYWORD_HOVERS[normalized]) {
      return new vscode.Hover(new vscode.MarkdownString(`**${normalized}**\n\n${KEYWORD_HOVERS[normalized]}`));
    }

    if (token.startsWith("@")) {
      const params = await this.loadBindParams(document.uri);
      const key = token.replace(/^@+/, "");
      if (Object.prototype.hasOwnProperty.call(params, key)) {
        const value = JSON.stringify(params[key], null, 2);
        return new vscode.Hover(new vscode.MarkdownString(`**${token}**\n\n\`\`\`json\n${value}\n\`\`\``));
      }
      return undefined;
    }

    const variableType = inferLetVariableType(document.getText(), token);
    if (variableType) {
      return new vscode.Hover(new vscode.MarkdownString(`Variable type: **${variableType}**`));
    }

    const activeConnection = await this.connectionManager.getActiveConnection();
    if (!activeConnection) {
      return undefined;
    }

    const collections = await this.schemaService.getCollections(activeConnection.id, activeConnection.database);
    const collection = collections.find((entry) => entry.name === token);
    if (!collection) {
      return undefined;
    }

    return new vscode.Hover(
      new vscode.MarkdownString(
        `Collection **${collection.name}**\n\nType: ${collection.type}\n\nCount: ${collection.count ?? "unknown"}`
      )
    );
  }
}
