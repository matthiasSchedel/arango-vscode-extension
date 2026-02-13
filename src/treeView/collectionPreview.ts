import * as vscode from "vscode";
import type { ArangoClient } from "../types";
import { CollectionTreeItem } from "./treeItems";

export async function openCollectionPreview(item: CollectionTreeItem, client: ArangoClient): Promise<void> {
  const docs = await client.sampleDocuments(item.connection.id, item.database, item.collection.name, 20);
  const content = JSON.stringify(docs, null, 2);
  const uri = vscode.Uri.parse(`untitled:${item.collection.name}.preview.json`);
  const document = await vscode.workspace.openTextDocument(uri);
  const editor = await vscode.window.showTextDocument(document, { preview: false });
  await editor.edit((editBuilder) => {
    editBuilder.insert(new vscode.Position(0, 0), content);
  });
}
