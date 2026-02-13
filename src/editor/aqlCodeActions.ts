import * as vscode from "vscode";

export class AqlCodeActions implements vscode.CodeActionProvider {
  public static readonly providedCodeActionKinds = [vscode.CodeActionKind.RefactorExtract];

  provideCodeActions(document: vscode.TextDocument, range: vscode.Range): vscode.CodeAction[] {
    const selectedText = document.getText(range).trim();
    if (!selectedText) {
      return [];
    }

    const wrap = new vscode.CodeAction("Wrap in subquery", vscode.CodeActionKind.RefactorExtract);
    wrap.edit = new vscode.WorkspaceEdit();
    wrap.edit.replace(document.uri, range, `(FOR item IN (${selectedText}) RETURN item)`);

    const extract = new vscode.CodeAction("Extract to LET variable", vscode.CodeActionKind.RefactorExtract);
    extract.edit = new vscode.WorkspaceEdit();
    const variableName = "extractedValue";
    const fullRange = new vscode.Range(0, 0, 0, 0);
    extract.edit.insert(document.uri, fullRange.start, `LET ${variableName} = ${selectedText}\n`);
    extract.edit.replace(document.uri, range, variableName);

    return [wrap, extract];
  }
}
