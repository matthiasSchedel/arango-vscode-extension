import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { describe, expect, it } from "vitest";
import { BindParametersService } from "../../src/query/bindParameters";

async function tempDir(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "arangodb-bind-"));
}

describe("BindParametersService", () => {
  it("loads .aqlparams.json when present", async () => {
    const dir = await tempDir();
    const aql = path.join(dir, "query.aql");
    const params = path.join(dir, "query.aqlparams.json");
    await fs.writeFile(aql, "RETURN @value", "utf8");
    await fs.writeFile(params, '{"value":42}', "utf8");

    const service = new BindParametersService();
    const loaded = await service.load(vscode.Uri.file(aql));
    expect(loaded).toEqual({ value: 42 });
  });

  it("returns empty object if file missing", async () => {
    const dir = await tempDir();
    const aql = path.join(dir, "query.aql");
    await fs.writeFile(aql, "RETURN @value", "utf8");

    const service = new BindParametersService();
    const loaded = await service.load(vscode.Uri.file(aql));
    expect(loaded).toEqual({});
  });

  it("returns empty object on invalid json", async () => {
    const dir = await tempDir();
    const aql = path.join(dir, "query.aql");
    const params = path.join(dir, "query.aqlparams.json");
    await fs.writeFile(aql, "RETURN @value", "utf8");
    await fs.writeFile(params, "{", "utf8");

    const service = new BindParametersService();
    const loaded = await service.load(vscode.Uri.file(aql));
    expect(loaded).toEqual({});
  });
});
