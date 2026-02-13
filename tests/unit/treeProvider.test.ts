import * as vscode from "vscode";
import { describe, expect, it } from "vitest";
import { ConnectionTreeProvider } from "../../src/treeView/connectionTreeProvider";
import { ConnectionTreeItem, DatabaseTreeItem } from "../../src/treeView/treeItems";

describe("ConnectionTreeProvider", () => {
  it("shows root connections", async () => {
    const provider = new ConnectionTreeProvider(
      vscode.Uri.file("/tmp"),
      { getConnections: async () => [{ id: "c1", name: "Local", database: "_system", online: true }] } as never,
      { listDatabases: async () => ["_system"] } as never,
      { getCollections: async () => [] } as never
    );

    const children = await provider.getChildren();
    expect(children).toHaveLength(1);
    expect(children[0]).toBeInstanceOf(ConnectionTreeItem);
  });

  it("shows databases when connected", async () => {
    const provider = new ConnectionTreeProvider(
      vscode.Uri.file("/tmp"),
      { getConnections: async () => [] } as never,
      { listDatabases: async () => ["_system", "analytics"] } as never,
      { getCollections: async () => [] } as never
    );

    const dbs = await provider.getChildren(
      new ConnectionTreeItem({ id: "c1", name: "Local", database: "_system", online: true } as never)
    );
    expect(dbs).toHaveLength(2);
  });

  it("hides system collections by default", async () => {
    const provider = new ConnectionTreeProvider(
      vscode.Uri.file("/tmp"),
      { getConnections: async () => [] } as never,
      { listDatabases: async () => [] } as never,
      {
        getCollections: async () => [
          { name: "_users", type: "system", isSystem: true },
          { name: "users", type: "document", isSystem: false }
        ]
      } as never
    );

    const items = await provider.getChildren(
      new DatabaseTreeItem({ id: "c1", name: "Local", database: "_system", online: true } as never, "_system")
    );

    expect(items).toHaveLength(1);
  });

  it("shows system collections when enabled", async () => {
    (vscode.workspace as unknown as { __setConfiguration(key: string, value: unknown): void }).__setConfiguration(
      "showSystemCollections",
      true
    );

    const provider = new ConnectionTreeProvider(
      vscode.Uri.file("/tmp"),
      { getConnections: async () => [] } as never,
      { listDatabases: async () => [] } as never,
      {
        getCollections: async () => [
          { name: "_users", type: "system", isSystem: true },
          { name: "users", type: "document", isSystem: false }
        ]
      } as never
    );

    const items = await provider.getChildren(
      new DatabaseTreeItem({ id: "c1", name: "Local", database: "_system", online: true } as never, "_system")
    );

    expect(items).toHaveLength(2);
  });
});
