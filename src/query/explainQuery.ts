import { ConnectionManager } from "../connectionManager";
import type { ArangoClient, ExplainResult } from "../types";
import { BindParametersService } from "./bindParameters";

export class ExplainQueryService {
  constructor(
    private readonly connectionManager: ConnectionManager,
    private readonly client: ArangoClient,
    private readonly bindParameters: BindParametersService,
  ) {}

  async explain(
    documentUri: vscode.Uri,
    query: string,
  ): Promise<ExplainResult> {
    const activeConnection = await this.connectionManager.getActiveConnection();
    if (!activeConnection) {
      throw new Error("No active ArangoDB connection.");
    }

    const bindVars = await this.bindParameters.load(documentUri);
    return this.client.explain(
      activeConnection.id,
      activeConnection.database,
      query,
      bindVars,
    );
  }
}
import type * as vscode from "vscode";
