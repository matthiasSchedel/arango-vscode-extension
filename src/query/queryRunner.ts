import * as vscode from "vscode";
import { ConnectionManager } from "../connectionManager";
import type { ArangoClient, QueryExecutionResult } from "../types";
import { BindParametersService } from "./bindParameters";
import { QueryHistoryService } from "./queryHistory";

interface RunOptions {
  selectionOnly?: boolean;
}

function extractQuery(editor: vscode.TextEditor, selectionOnly: boolean): string {
  if (selectionOnly && !editor.selection.isEmpty) {
    return editor.document.getText(editor.selection);
  }

  return editor.document.getText();
}

function hasBindParams(query: string): boolean {
  return /@@?[A-Za-z_][A-Za-z0-9_]*/.test(query);
}

export class QueryRunner {
  constructor(
    private readonly connectionManager: ConnectionManager,
    private readonly client: ArangoClient,
    private readonly bindParameters: BindParametersService,
    private readonly history: QueryHistoryService
  ) {}

  async runFromActiveEditor(options?: RunOptions): Promise<QueryExecutionResult> {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== "aql") {
      throw new Error("Open an AQL file to run a query.");
    }

    return this.runDocument(editor, options);
  }

  async runDocument(editor: vscode.TextEditor, options?: RunOptions): Promise<QueryExecutionResult> {
    const activeConnection = await this.connectionManager.getActiveConnection();
    if (!activeConnection) {
      throw new Error("No active ArangoDB connection.");
    }

    const query = extractQuery(editor, options?.selectionOnly ?? true).trim();
    if (!query) {
      throw new Error("Query is empty.");
    }

    const bindVars = await this.bindParameters.load(editor.document.uri);
    if (hasBindParams(query) && Object.keys(bindVars).length === 0) {
      await this.bindParameters.maybeCreateParamsFile(editor.document.uri);
    }

    const config = vscode.workspace.getConfiguration("arangodb");
    const timeout = config.get<number>("queryTimeout", 30000);
    const maxResults = config.get<number>("maxResults", 1000);

    const result = await this.client.query(activeConnection.id, activeConnection.database, query, bindVars, {
      timeout,
      maxResults
    });

    await this.history.add({
      query,
      timestamp: Date.now(),
      executionTimeMs: result.stats.executionTimeMs,
      resultCount: result.count,
      connectionId: activeConnection.id,
      database: activeConnection.database
    });

    return result;
  }
}
