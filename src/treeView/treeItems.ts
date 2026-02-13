import * as vscode from "vscode";
import type { CollectionInfo, StoredConnection } from "../types";

export class ConnectionTreeItem extends vscode.TreeItem {
  constructor(public readonly connection: StoredConnection) {
    super(connection.name, vscode.TreeItemCollapsibleState.Collapsed);
    this.description = `${connection.database} • ${connection.online ? "online" : "offline"}`;
    this.contextValue = "connection";
    this.iconPath = new vscode.ThemeIcon(
      connection.online ? "plug" : "circle-slash",
    );
  }
}

export class DatabaseTreeItem extends vscode.TreeItem {
  constructor(
    public readonly connection: StoredConnection,
    public readonly database: string,
  ) {
    super(database, vscode.TreeItemCollapsibleState.Collapsed);
    this.contextValue = "database";
    this.iconPath = new vscode.ThemeIcon("database");
    this.description = connection.name;
  }
}

function getCollectionIconPath(
  extensionUri: vscode.Uri,
  type: CollectionInfo["type"],
): vscode.ThemeIcon | { light: vscode.Uri; dark: vscode.Uri } {
  if (type === "edge") {
    return {
      light: vscode.Uri.joinPath(extensionUri, "media", "collection-edge.svg"),
      dark: vscode.Uri.joinPath(extensionUri, "media", "collection-edge.svg"),
    };
  }

  if (type === "system") {
    return {
      light: vscode.Uri.joinPath(
        extensionUri,
        "media",
        "collection-system.svg",
      ),
      dark: vscode.Uri.joinPath(extensionUri, "media", "collection-system.svg"),
    };
  }

  return {
    light: vscode.Uri.joinPath(
      extensionUri,
      "media",
      "collection-document.svg",
    ),
    dark: vscode.Uri.joinPath(extensionUri, "media", "collection-document.svg"),
  };
}

export class CollectionTreeItem extends vscode.TreeItem {
  constructor(
    private readonly extensionUri: vscode.Uri,
    public readonly connection: StoredConnection,
    public readonly database: string,
    public readonly collection: CollectionInfo,
  ) {
    super(collection.name, vscode.TreeItemCollapsibleState.None);
    this.contextValue = "collection";
    this.description =
      collection.count === undefined ? "" : `${collection.count}`;
    this.iconPath = getCollectionIconPath(extensionUri, collection.type);
    this.command = {
      command: "arangodb.openCollectionPreview",
      title: "Open Collection Preview",
      arguments: [this],
    };
  }
}

export class ActionTreeItem extends vscode.TreeItem {
  constructor(label: string, command: vscode.Command) {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.command = command;
    this.contextValue = "action";
    this.iconPath = new vscode.ThemeIcon("play");
  }
}

export type ArangoTreeItem =
  | ConnectionTreeItem
  | DatabaseTreeItem
  | CollectionTreeItem
  | ActionTreeItem;
