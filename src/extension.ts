import * as fs from "node:fs/promises";
import * as path from "node:path";
import { Database } from "arangojs";
import * as vscode from "vscode";
import {
  ConnectionManager,
  promptForConnectionInput,
} from "./connectionManager";
import { ArangoClientPool } from "./db/arangoClient";
import { SchemaIntrospectionService } from "./db/schemaIntrospection";
import { AqlCodeActions } from "./editor/aqlCodeActions";
import { AqlCompletionProvider } from "./editor/aqlCompletionProvider";
import { AqlDefinitionProvider } from "./editor/aqlDefinitionProvider";
import { AqlDiagnostics } from "./editor/aqlDiagnostics";
import { AqlHoverProvider } from "./editor/aqlHoverProvider";
import { BindParametersService } from "./query/bindParameters";
import { ExplainQueryService } from "./query/explainQuery";
import { QueryHistoryService } from "./query/queryHistory";
import { QueryRunner } from "./query/queryRunner";
import { ResultsPanel } from "./results/resultsPanel";
import { openCollectionPreview } from "./treeView/collectionPreview";
import { ConnectionTreeProvider } from "./treeView/connectionTreeProvider";
import { CollectionTreeItem, ConnectionTreeItem } from "./treeView/treeItems";
import type { ConnectionWithPassword } from "./types";
import { TelemetryService } from "./utils/telemetry";

async function testRawConnection(
  connection: ConnectionWithPassword,
): Promise<boolean> {
  const db = new Database({
    url: connection.url,
    databaseName: connection.database,
    auth: {
      username: connection.username,
      password: connection.password,
    },
  });
  await db.version();
  return true;
}

function getCurrentQuery(editor: vscode.TextEditor): string {
  if (!editor.selection.isEmpty) {
    return editor.document.getText(editor.selection).trim();
  }
  return editor.document.getText().trim();
}

export async function activate(
  context: vscode.ExtensionContext,
): Promise<void> {
  try {
    const startedAt = Date.now();
    const telemetry = new TelemetryService(
      "arangodb-community.arangodb-vscode",
      "0.1.0",
    );
    context.subscriptions.push(telemetry);

    const output = vscode.window.createOutputChannel("ArangoDB");
    context.subscriptions.push(output);
    output.appendLine("Activating ArangoDB extension...");

    const connectionManager = new ConnectionManager(context, async (conn) =>
      testRawConnection(conn),
    );
    const client = new ArangoClientPool((connectionId) =>
      connectionManager.getConnectionWithPassword(connectionId),
    );
    const schemaService = new SchemaIntrospectionService(client);
    const treeProvider = new ConnectionTreeProvider(
      context.extensionUri,
      connectionManager,
      client,
      schemaService,
    );
    let treeView: vscode.TreeView<unknown> | undefined;
    try {
      treeView = vscode.window.createTreeView("arangodb-connections", {
        treeDataProvider: treeProvider,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      output.appendLine(`[activation] Tree view init failed: ${message}`);
      void vscode.window.showErrorMessage(
        `ArangoDB tree view initialization failed: ${message}`,
      );
    }

    const bindParameters = new BindParametersService();
    const queryHistory = new QueryHistoryService(context.globalState);
    const queryRunner = new QueryRunner(
      connectionManager,
      client,
      bindParameters,
      queryHistory,
    );
    const explainService = new ExplainQueryService(
      connectionManager,
      client,
      bindParameters,
    );
    const resultsPanel = new ResultsPanel(context.extensionUri);

    const statusBar = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left,
      110,
    );
    statusBar.command = "arangodb.quickSwitchConnection";
    statusBar.show();
    context.subscriptions.push(statusBar);
    if (treeView) {
      context.subscriptions.push(treeView);
    }

    const updateStatusBar = async (): Promise<void> => {
      const connection = await connectionManager.getActiveConnection();
      if (connection) {
        statusBar.text = `$(database) ArangoDB: ${connection.name}/${connection.database}`;
        statusBar.tooltip = connection.online ? "Connected" : "Disconnected";
      } else {
        statusBar.text = "$(database) ArangoDB: disconnected";
        statusBar.tooltip = "Click to select connection";
      }
    };

    const refreshAll = async (): Promise<void> => {
      treeProvider.refresh();
      await updateStatusBar();
    };

    context.subscriptions.push(
      vscode.languages.registerCompletionItemProvider(
        { language: "aql" },
        new AqlCompletionProvider(connectionManager, schemaService, (uri) =>
          bindParameters.load(uri),
        ),
        "@",
        ".",
        " ",
      ),
      vscode.languages.registerHoverProvider(
        { language: "aql" },
        new AqlHoverProvider(connectionManager, schemaService, (uri) =>
          bindParameters.load(uri),
        ),
      ),
      vscode.languages.registerDefinitionProvider(
        { language: "aql" },
        new AqlDefinitionProvider(connectionManager),
      ),
      vscode.languages.registerCodeActionsProvider(
        { language: "aql" },
        new AqlCodeActions(),
        {
          providedCodeActionKinds: AqlCodeActions.providedCodeActionKinds,
        },
      ),
    );

    const diagnostics = new AqlDiagnostics(connectionManager, client, (uri) =>
      bindParameters.load(uri),
    );
    diagnostics.register(context);
    context.subscriptions.push(diagnostics);

    context.subscriptions.push(
      vscode.commands.registerCommand("arangodb.addConnection", async () => {
        const input = await promptForConnectionInput();
        if (!input) {
          return;
        }

        const connection = await connectionManager.addConnection(input);
        await connectionManager.setActiveConnection(connection.id);
        const test = await connectionManager.testConnection(connection.id);

        if (test.ok) {
          vscode.window.showInformationMessage(`${connection.name} connected.`);
        } else {
          vscode.window.showWarningMessage(
            `Connection created but test failed: ${test.message}`,
          );
        }

        telemetry.sendEvent("connection_added");
        await refreshAll();
      }),

      vscode.commands.registerCommand(
        "arangodb.editConnection",
        async (item?: ConnectionTreeItem) => {
          const source =
            item?.connection ?? (await connectionManager.getActiveConnection());
          if (!source) {
            vscode.window.showWarningMessage("No connection selected.");
            return;
          }

          const current = await connectionManager.getConnectionWithPassword(
            source.id,
          );
          if (!current) {
            return;
          }

          const next = await promptForConnectionInput(current);
          if (!next) {
            return;
          }

          await connectionManager.editConnection(source.id, next);
          await refreshAll();
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.removeConnection",
        async (item?: ConnectionTreeItem) => {
          const source =
            item?.connection ?? (await connectionManager.getActiveConnection());
          if (!source) {
            vscode.window.showWarningMessage("No connection selected.");
            return;
          }

          const confirm = await vscode.window.showWarningMessage(
            `Remove connection ${source.name}?`,
            "Remove",
          );
          if (confirm !== "Remove") {
            return;
          }

          await connectionManager.removeConnection(source.id);
          await refreshAll();
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.testConnection",
        async (item?: ConnectionTreeItem) => {
          const source =
            item?.connection ?? (await connectionManager.getActiveConnection());
          if (!source) {
            vscode.window.showWarningMessage("No connection selected.");
            return;
          }

          const result = await connectionManager.testConnection(source.id);
          if (result.ok) {
            vscode.window.showInformationMessage(
              `Connection ${source.name} successful.`,
            );
          } else {
            vscode.window.showErrorMessage(
              `Connection failed: ${result.message}`,
            );
          }
          await refreshAll();
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.quickSwitchConnection",
        async () => {
          const connections = await connectionManager.getConnections();
          if (!connections.length) {
            vscode.window.showInformationMessage("No connections configured.");
            return;
          }

          const picked = await vscode.window.showQuickPick(
            connections.map((connection) => ({
              label: connection.name,
              description: `${connection.url} (${connection.database})`,
              connection,
            })),
            { placeHolder: "Select active ArangoDB connection" },
          );

          if (!picked) {
            return;
          }

          await connectionManager.setActiveConnection(picked.connection.id);
          const result = await connectionManager.testConnection(
            picked.connection.id,
          );
          if (!result.ok) {
            vscode.window.showWarningMessage(
              `Selected connection is offline: ${result.message}`,
            );
          }
          await refreshAll();
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.refreshConnections",
        async () => {
          schemaService.invalidate();
          treeProvider.refresh();
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.openCollectionPreview",
        async (item: CollectionTreeItem) => {
          await openCollectionPreview(item, client);
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.queryCollection",
        async (item: CollectionTreeItem) => {
          const content = `FOR doc IN ${item.collection.name}\n  RETURN doc\n`;
          const document = await vscode.workspace.openTextDocument({
            language: "aql",
            content,
          });
          await vscode.window.showTextDocument(document, { preview: false });
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.viewIndexes",
        async (item: CollectionTreeItem) => {
          const indexes = await schemaService.getIndexes(
            item.connection.id,
            item.database,
            item.collection.name,
          );
          output.clear();
          output.appendLine(`Indexes for ${item.collection.name}:`);
          output.appendLine(JSON.stringify(indexes, null, 2));
          output.show(true);
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.collectionProperties",
        async (item: CollectionTreeItem) => {
          const properties = await schemaService.getCollectionProperties(
            item.connection.id,
            item.database,
            item.collection.name,
          );
          output.clear();
          output.appendLine(`Properties for ${item.collection.name}:`);
          output.appendLine(JSON.stringify(properties, null, 2));
          output.show(true);
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.insertDocument",
        async (item: CollectionTreeItem) => {
          const workspaceFolder =
            vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? "/tmp";
          const filename = `.arangodb-insert-${item.collection.name}.json`;
          const filePath = path.join(workspaceFolder, filename);
          await fs.writeFile(filePath, "{}\n", "utf8");
          const uri = vscode.Uri.file(filePath);
          await vscode.window.showTextDocument(uri, { preview: false });
          vscode.window.showInformationMessage(
            `Edit and save ${filename} to insert into ${item.collection.name}.`,
          );

          const disposable = vscode.workspace.onDidSaveTextDocument(
            async (document) => {
              if (document.uri.fsPath !== filePath) {
                return;
              }

              try {
                const payload = JSON.parse(document.getText()) as Record<
                  string,
                  unknown
                >;
                await client.insertDocument(
                  item.connection.id,
                  item.database,
                  item.collection.name,
                  payload,
                );
                vscode.window.showInformationMessage(
                  `Document inserted into ${item.collection.name}.`,
                );
                schemaService.invalidate(item.connection.id);
                treeProvider.refresh();
              } catch (error) {
                const message =
                  error instanceof Error
                    ? error.message
                    : "Invalid JSON payload";
                vscode.window.showErrorMessage(
                  `Failed to insert document: ${message}`,
                );
              }
            },
          );

          setTimeout(() => disposable.dispose(), 5 * 60_000);
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.truncateCollection",
        async (item: CollectionTreeItem) => {
          const confirm = await vscode.window.showWarningMessage(
            `Truncate collection ${item.collection.name}? This cannot be undone.`,
            "Truncate",
          );
          if (confirm !== "Truncate") {
            return;
          }

          await client.truncateCollection(
            item.connection.id,
            item.database,
            item.collection.name,
          );
          vscode.window.showInformationMessage(
            `Collection ${item.collection.name} truncated.`,
          );
          schemaService.invalidate(item.connection.id);
          treeProvider.refresh();
        },
      ),

      vscode.commands.registerCommand(
        "arangodb.dropCollection",
        async (item: CollectionTreeItem) => {
          const first = await vscode.window.showWarningMessage(
            `Drop collection ${item.collection.name}? This is destructive.`,
            "Continue",
          );
          if (first !== "Continue") {
            return;
          }

          const typed = await vscode.window.showInputBox({
            prompt: `Type ${item.collection.name} to confirm drop`,
            ignoreFocusOut: true,
          });

          if (typed !== item.collection.name) {
            vscode.window.showInformationMessage("Drop cancelled.");
            return;
          }

          await client.dropCollection(
            item.connection.id,
            item.database,
            item.collection.name,
          );
          vscode.window.showInformationMessage(
            `Collection ${item.collection.name} dropped.`,
          );
          schemaService.invalidate(item.connection.id);
          treeProvider.refresh();
        },
      ),

      vscode.commands.registerCommand("arangodb.runQuery", async () => {
        try {
          const result = await queryRunner.runFromActiveEditor({
            selectionOnly: true,
          });
          await resultsPanel.show(result);
          vscode.window.setStatusBarMessage(
            `ArangoDB: ${result.count} results in ${result.stats.executionTimeMs}ms`,
            5_000,
          );
          telemetry.sendEvent("query_run", {
            resultCount: String(result.count),
          });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Failed to run query";
          vscode.window.showErrorMessage(message);
        }
      }),

      vscode.commands.registerCommand("arangodb.runSelectedQuery", async () => {
        try {
          const editor = vscode.window.activeTextEditor;
          if (!editor) {
            return;
          }
          const result = await queryRunner.runDocument(editor, {
            selectionOnly: true,
          });
          await resultsPanel.show(result);
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "Failed to run selected query";
          vscode.window.showErrorMessage(message);
        }
      }),

      vscode.commands.registerCommand("arangodb.explainQuery", async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor || editor.document.languageId !== "aql") {
          vscode.window.showWarningMessage(
            "Open an AQL file to explain a query.",
          );
          return;
        }

        const query = getCurrentQuery(editor);
        if (!query) {
          vscode.window.showWarningMessage("Query is empty.");
          return;
        }

        try {
          const [result, plan] = await Promise.all([
            queryRunner.runDocument(editor, { selectionOnly: true }),
            explainService.explain(editor.document.uri, query),
          ]);
          await resultsPanel.show(result, plan);
          telemetry.sendEvent("query_explain");
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Explain failed";
          vscode.window.showErrorMessage(message);
        }
      }),

      vscode.commands.registerCommand("arangodb.queryHistory", async () => {
        const history = await queryHistory.getAll();
        if (!history.length) {
          vscode.window.showInformationMessage("Query history is empty.");
          return;
        }

        const picked = await vscode.window.showQuickPick(
          history.map((entry) => ({
            label: entry.query.replace(/\s+/g, " ").slice(0, 100),
            description: `${new Date(entry.timestamp).toLocaleString()} • ${entry.resultCount} rows • ${entry.executionTimeMs}ms`,
            entry,
          })),
          { placeHolder: "Select a query from history" },
        );

        if (!picked) {
          return;
        }

        const document = await vscode.workspace.openTextDocument({
          language: "aql",
          content: `${picked.entry.query}\n`,
        });
        await vscode.window.showTextDocument(document, { preview: false });
      }),
    );

    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration("arangodb.showSystemCollections")) {
          treeProvider.refresh();
        }
      }),
    );

    const autoConnect = vscode.workspace
      .getConfiguration("arangodb")
      .get<boolean>("autoConnect", true);
    if (autoConnect) {
      const active = await connectionManager.getActiveConnection();
      if (active) {
        void connectionManager
          .testConnection(active.id)
          .then(() => refreshAll());
      }
    }

    await refreshAll();
    output.appendLine(
      `ArangoDB extension activated in ${Date.now() - startedAt}ms`,
    );
    telemetry.sendEvent("extension_activated", {
      activationMs: String(Date.now() - startedAt),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const output = vscode.window.createOutputChannel("ArangoDB");
    output.appendLine(`[activation] fatal error: ${message}`);
    context.subscriptions.push(output);
    void vscode.window.showErrorMessage(
      `ArangoDB extension activation failed: ${message}`,
    );
    context.subscriptions.push(
      vscode.commands.registerCommand("arangodb.addConnection", async () => {
        void vscode.window.showErrorMessage(
          `ArangoDB extension is not fully active: ${message}`,
        );
      }),
      vscode.commands.registerCommand(
        "arangodb.refreshConnections",
        async () => {
          void vscode.window.showErrorMessage(
            `ArangoDB extension is not fully active: ${message}`,
          );
        },
      ),
    );
    throw error;
  }
}

export function deactivate(): void {
  // no-op; disposables are managed in extension context
}
