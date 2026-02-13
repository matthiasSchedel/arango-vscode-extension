import * as vscode from "vscode";
import type { ArangoClient } from "../types";
import { ConnectionManager } from "../connectionManager";
import { SchemaIntrospectionService } from "../db/schemaIntrospection";
import {
  ActionTreeItem,
  ArangoTreeItem,
  CollectionTreeItem,
  ConnectionTreeItem,
  DatabaseTreeItem,
} from "./treeItems";

export class ConnectionTreeProvider implements vscode.TreeDataProvider<ArangoTreeItem> {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<
    ArangoTreeItem | undefined | void
  >();
  readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly connectionManager: ConnectionManager,
    private readonly client: ArangoClient,
    private readonly schemaService: SchemaIntrospectionService,
  ) {}

  refresh(): void {
    this.onDidChangeTreeDataEmitter.fire();
  }

  getTreeItem(element: ArangoTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: ArangoTreeItem): Promise<ArangoTreeItem[]> {
    if (!element) {
      const connections = await this.connectionManager.getConnections();
      return connections.map(
        (connection) => new ConnectionTreeItem(connection),
      );
    }

    if (element instanceof ConnectionTreeItem) {
      if (!element.connection.online) {
        return [
          new ActionTreeItem("Connect", {
            command: "arangodb.testConnection",
            title: "Connect",
            arguments: [element],
          }),
        ];
      }

      try {
        const databases = await this.client.listDatabases(
          element.connection.id,
        );
        return databases.map(
          (database) => new DatabaseTreeItem(element.connection, database),
        );
      } catch {
        return [];
      }
    }

    if (element instanceof DatabaseTreeItem) {
      try {
        const config = vscode.workspace.getConfiguration("arangodb");
        const showSystemCollections = config.get<boolean>(
          "showSystemCollections",
          false,
        );
        const collections = await this.schemaService.getCollections(
          element.connection.id,
          element.database,
        );
        return collections
          .filter((collection) => showSystemCollections || !collection.isSystem)
          .map(
            (collection) =>
              new CollectionTreeItem(
                this.extensionUri,
                element.connection,
                element.database,
                collection,
              ),
          );
      } catch {
        return [];
      }
    }

    return [];
  }

  async findCollectionItem(
    connectionId: string,
    database: string,
    collection: string,
  ): Promise<CollectionTreeItem | undefined> {
    const connection =
      await this.connectionManager.getConnectionById(connectionId);
    if (!connection) {
      return undefined;
    }

    const collections = await this.schemaService.getCollections(
      connectionId,
      database,
    );
    const hit = collections.find((entry) => entry.name === collection);
    return hit
      ? new CollectionTreeItem(this.extensionUri, connection, database, hit)
      : undefined;
  }
}
