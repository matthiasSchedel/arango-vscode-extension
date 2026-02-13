import * as vscode from "vscode";
import { ConnectionManager } from "../connectionManager";
import type { ArangoClient } from "../types";

export type BindParamsLoader = (aqlDocumentUri: vscode.Uri) => Promise<Record<string, unknown>>;

export class AqlDiagnostics implements vscode.Disposable {
  private readonly diagnostics = vscode.languages.createDiagnosticCollection("aql");
  private readonly timers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly connectionManager: ConnectionManager,
    private readonly client: ArangoClient,
    private readonly loadBindParams: BindParamsLoader
  ) {}

  register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
      this.diagnostics,
      vscode.workspace.onDidCloseTextDocument((doc) => {
        this.diagnostics.delete(doc.uri);
      }),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.languageId !== "aql") {
          return;
        }

        const enabled = vscode.workspace.getConfiguration("arangodb").get<boolean>("validateOnType", true);
        if (!enabled) {
          return;
        }

        const key = event.document.uri.toString();
        const existing = this.timers.get(key);
        if (existing) {
          clearTimeout(existing);
        }

        const timer = setTimeout(() => {
          void this.validateDocument(event.document);
        }, 300);
        this.timers.set(key, timer);
      })
    );
  }

  async validateDocument(document: vscode.TextDocument): Promise<void> {
    if (document.languageId !== "aql") {
      return;
    }

    const activeConnection = await this.connectionManager.getActiveConnection();
    if (!activeConnection) {
      this.diagnostics.set(document.uri, []);
      return;
    }

    const entries: vscode.Diagnostic[] = [];
    const parseResult = await this.client.parse(activeConnection.id, activeConnection.database, document.getText());

    if (!parseResult.ok) {
      const line = Math.max(0, (parseResult.line ?? 1) - 1);
      const column = Math.max(0, (parseResult.column ?? 1) - 1);
      const range = new vscode.Range(line, column, line, column + 1);
      entries.push(new vscode.Diagnostic(range, parseResult.message, vscode.DiagnosticSeverity.Error));
    }

    const params = await this.loadBindParams(document.uri);
    const referenced = new Set(document.getText().match(/@@?[A-Za-z_][A-Za-z0-9_]*/g)?.map((v) => v.replace(/^@+/, "")) ?? []);
    for (const key of referenced) {
      if (!Object.prototype.hasOwnProperty.call(params, key)) {
        const idx = document.getText().indexOf(`@${key}`);
        if (idx >= 0) {
          const start = document.positionAt(idx);
          const end = document.positionAt(idx + key.length + 1);
          entries.push(
            new vscode.Diagnostic(
              new vscode.Range(start, end),
              `Bind parameter @${key} not provided in .aqlparams.json`,
              vscode.DiagnosticSeverity.Warning
            )
          );
        }
      }
    }

    this.diagnostics.set(document.uri, entries);
  }

  dispose(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.diagnostics.dispose();
  }
}
