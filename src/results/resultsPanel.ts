import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as vscode from "vscode";
import type { ExplainResult, QueryExecutionResult } from "../types";

function toCsv(rows: unknown[]): string {
  if (!rows.length) {
    return "";
  }

  const objectRows = rows.map((row) =>
    typeof row === "object" && row !== null ? row : { value: row },
  );
  const columns = [
    ...new Set(
      objectRows.flatMap((row) => Object.keys(row as Record<string, unknown>)),
    ),
  ];

  const header = columns.join(",");
  const lines = objectRows.map((row) =>
    columns
      .map((col) => {
        const value = (row as Record<string, unknown>)[col];
        const text =
          typeof value === "string" ? value : JSON.stringify(value ?? "");
        return `"${String(text).replaceAll('"', '""')}"`;
      })
      .join(","),
  );

  return [header, ...lines].join("\n");
}

export class ResultsPanel {
  private panel: vscode.WebviewPanel | undefined;

  constructor(private readonly extensionUri: vscode.Uri) {}

  async show(
    result: QueryExecutionResult,
    explain?: ExplainResult,
  ): Promise<void> {
    const positionSetting = vscode.workspace
      .getConfiguration("arangodb")
      .get<string>("resultPanelPosition", "beside");
    const viewColumn =
      positionSetting === "below"
        ? vscode.ViewColumn.Two
        : vscode.ViewColumn.Beside;

    if (!this.panel) {
      this.panel = vscode.window.createWebviewPanel(
        "arangodbResults",
        "ArangoDB Results",
        viewColumn,
        {
          enableScripts: true,
          retainContextWhenHidden: true,
          localResourceRoots: [
            vscode.Uri.joinPath(this.extensionUri, "src", "results"),
            vscode.Uri.joinPath(this.extensionUri, "media"),
          ],
        },
      );

      this.panel.onDidDispose(() => {
        this.panel = undefined;
      });

      this.panel.webview.html = await this.getHtml(this.panel.webview);
      this.panel.webview.onDidReceiveMessage(async (message) => {
        if (message.type !== "export") {
          return;
        }

        const target = await vscode.window.showSaveDialog({
          saveLabel: "Export Results",
          filters:
            message.format === "csv" ? { CSV: ["csv"] } : { JSON: ["json"] },
        });

        if (!target) {
          return;
        }

        const content =
          message.format === "csv"
            ? toCsv(message.rows)
            : JSON.stringify(message.rows, null, 2);
        await fs.writeFile(target.fsPath, content, "utf8");
        vscode.window.showInformationMessage(
          `Results exported to ${path.basename(target.fsPath)}.`,
        );
      });
    }

    this.panel.reveal(viewColumn, true);
    this.panel.webview.postMessage({
      type: "render",
      rows: result.rows,
      stats: {
        ...result.stats,
        resultCount: result.count,
      },
      plan: explain?.plan ?? null,
    });
  }

  private async getHtml(webview: vscode.Webview): Promise<string> {
    const templatePath = vscode.Uri.joinPath(
      this.extensionUri,
      "src",
      "results",
      "resultsWebview.html",
    );
    const cssUri = webview.asWebviewUri(
      vscode.Uri.joinPath(
        this.extensionUri,
        "src",
        "results",
        "resultsWebview.css",
      ),
    );
    const jsUri = webview.asWebviewUri(
      vscode.Uri.joinPath(
        this.extensionUri,
        "src",
        "results",
        "resultsWebview.js",
      ),
    );
    const html = await fs.readFile(templatePath.fsPath, "utf8");

    return html
      .replaceAll("__STYLE_URI__", cssUri.toString())
      .replaceAll("__SCRIPT_URI__", jsUri.toString())
      .replaceAll("__CSP_SOURCE__", webview.cspSource);
  }
}
