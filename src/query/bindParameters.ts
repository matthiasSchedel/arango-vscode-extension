import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as vscode from "vscode";

interface CacheEntry {
  mtimeMs: number;
  data: Record<string, unknown>;
}

export class BindParametersService {
  private readonly cache = new Map<string, CacheEntry>();

  async getParamsFilePath(aqlUri: vscode.Uri): Promise<vscode.Uri> {
    const parsed = path.parse(aqlUri.fsPath);
    const paramsPath = path.join(parsed.dir, `${parsed.name}.aqlparams.json`);
    return vscode.Uri.file(paramsPath);
  }

  async load(aqlUri: vscode.Uri): Promise<Record<string, unknown>> {
    const paramsUri = await this.getParamsFilePath(aqlUri);

    try {
      const stat = await fs.stat(paramsUri.fsPath);
      const cached = this.cache.get(paramsUri.fsPath);
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        return cached.data;
      }

      const content = await fs.readFile(paramsUri.fsPath, "utf8");
      const parsed = JSON.parse(content) as Record<string, unknown>;
      this.cache.set(paramsUri.fsPath, { mtimeMs: stat.mtimeMs, data: parsed });
      return parsed;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return {};
      }

      vscode.window.showErrorMessage("Invalid .aqlparams.json file. Please fix JSON syntax.", "Fix").then((choice) => {
        if (choice === "Fix") {
          void vscode.window.showTextDocument(paramsUri, { preview: false });
        }
      });
      return {};
    }
  }

  async maybeCreateParamsFile(aqlUri: vscode.Uri): Promise<void> {
    const paramsUri = await this.getParamsFilePath(aqlUri);

    try {
      await fs.access(paramsUri.fsPath);
    } catch {
      const create = await vscode.window.showWarningMessage(
        `Bind parameters file missing: ${path.basename(paramsUri.fsPath)}. Create it now?`,
        "Create"
      );

      if (create === "Create") {
        await fs.writeFile(paramsUri.fsPath, "{}\n", "utf8");
        await vscode.window.showTextDocument(paramsUri, { preview: false });
      }
    }
  }
}
