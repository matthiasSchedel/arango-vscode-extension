import * as path from "node:path";
import * as vscode from "vscode";
import { ConnectionManager } from "../connectionManager";
import { SchemaIntrospectionService } from "../db/schemaIntrospection";
import { AQL_FUNCTIONS } from "../utils/aqlFunctions";
import { AQL_KEYWORDS } from "../utils/aqlKeywords";

export type BindParamsLoader = (aqlDocumentUri: vscode.Uri) => Promise<Record<string, unknown>>;

function isInsideCommentOrString(text: string): boolean {
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (!inSingle && !inDouble && !inTemplate && char === "/" && next === "/") {
      return true;
    }

    if (!inSingle && !inDouble && !inTemplate && char === "/" && next === "*") {
      return true;
    }

    if (char === "'" && !inDouble && !inTemplate) {
      inSingle = !inSingle;
    } else if (char === '"' && !inSingle && !inTemplate) {
      inDouble = !inDouble;
    } else if (char === "`" && !inSingle && !inDouble) {
      inTemplate = !inTemplate;
    }
  }

  return inSingle || inDouble || inTemplate;
}

function findVariableCollectionMap(text: string): Map<string, string> {
  const map = new Map<string, string>();
  const regex = /FOR\s+([A-Za-z_][A-Za-z0-9_]*)\s+IN\s+([A-Za-z_][A-Za-z0-9_]*)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    map.set(match[1], match[2]);
  }
  return map;
}

export class AqlCompletionProvider implements vscode.CompletionItemProvider {
  constructor(
    private readonly connectionManager: ConnectionManager,
    private readonly schemaService: SchemaIntrospectionService,
    private readonly loadBindParams: BindParamsLoader
  ) {}

  async provideCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position
  ): Promise<vscode.CompletionItem[]> {
    const linePrefix = document.lineAt(position.line).text.slice(0, position.character);
    if (isInsideCommentOrString(linePrefix)) {
      return [];
    }

    const items: vscode.CompletionItem[] = [];
    const activeConnection = await this.connectionManager.getActiveConnection();

    const keywordPrefixMatch = /([A-Za-z_]*)$/.exec(linePrefix);
    const keywordPrefix = (keywordPrefixMatch?.[1] ?? "").toUpperCase();

    for (const keyword of AQL_KEYWORDS) {
      if (!keywordPrefix || keyword.startsWith(keywordPrefix)) {
        const item = new vscode.CompletionItem(keyword, vscode.CompletionItemKind.Keyword);
        items.push(item);
      }
    }

    for (const fn of AQL_FUNCTIONS) {
      if (!keywordPrefix || fn.name.startsWith(keywordPrefix)) {
        const item = new vscode.CompletionItem(fn.name, vscode.CompletionItemKind.Function);
        item.insertText = new vscode.SnippetString(`${fn.name}($1)`);
        item.detail = fn.signature;
        items.push(item);
      }
    }

    const needsCollectionSuggestions = /\b(IN|INTO)\s+[A-Za-z_]*$/i.test(linePrefix) || /FOR\s+\w+\s+IN\s*$/i.test(linePrefix);
    if (needsCollectionSuggestions && activeConnection) {
      const collections = await this.schemaService.getCollections(activeConnection.id, activeConnection.database);
      for (const collection of collections) {
        const item = new vscode.CompletionItem(collection.name, vscode.CompletionItemKind.Struct);
        item.detail = `${collection.type} collection`;
        items.push(item);
      }
    }

    if (/\bCOLLECT\s+[A-Za-z0-9_,\s=]*$/i.test(linePrefix)) {
      ["INTO", "AGGREGATE", "WITH COUNT"].forEach((label) => {
        items.push(new vscode.CompletionItem(label, vscode.CompletionItemKind.Keyword));
      });
    }

    if (/\bSORT\s+[A-Za-z0-9_.\s,]*$/i.test(linePrefix)) {
      ["ASC", "DESC"].forEach((label) => {
        items.push(new vscode.CompletionItem(label, vscode.CompletionItemKind.Keyword));
      });
    }

    if (/FOR\s+\w+\s*,\s*\w+\s*,\s*\w+\s+IN\s*$/i.test(linePrefix)) {
      ["OUTBOUND", "INBOUND", "ANY"].forEach((label) => {
        items.push(new vscode.CompletionItem(label, vscode.CompletionItemKind.Keyword));
      });
    }

    const dotMatch = /([A-Za-z_][A-Za-z0-9_]*)\.$/.exec(linePrefix);
    if (dotMatch && activeConnection) {
      const variableName = dotMatch[1];
      const map = findVariableCollectionMap(document.getText());
      const collectionName = map.get(variableName);
      if (collectionName) {
        const attributes = await this.schemaService.getCollectionAttributes(
          activeConnection.id,
          activeConnection.database,
          collectionName
        );

        for (const attribute of attributes) {
          items.push(new vscode.CompletionItem(attribute, vscode.CompletionItemKind.Field));
        }
      }
    }

    if (linePrefix.endsWith("@")) {
      const params = await this.loadBindParams(document.uri);
      for (const key of Object.keys(params)) {
        const item = new vscode.CompletionItem(key, vscode.CompletionItemKind.Variable);
        item.insertText = key;
        items.push(item);
      }
    }

    return items;
  }

  static getParamsFilePath(aqlPath: string): string {
    const parsed = path.parse(aqlPath);
    return path.join(parsed.dir, `${parsed.name}.aqlparams.json`);
  }
}
