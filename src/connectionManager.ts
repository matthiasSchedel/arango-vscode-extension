import * as vscode from "vscode";
import type { ConnectionInput, ConnectionWithPassword, ExtensionContextLike, StoredConnection } from "./types";

const CONNECTIONS_KEY = "arangodb.connections.v1";
const ACTIVE_CONNECTION_KEY = "arangodb.activeConnectionId";

export type ConnectionTester = (connection: ConnectionWithPassword) => Promise<boolean>;

export class ConnectionManager {
  private readonly context: ExtensionContextLike;
  private readonly tester?: ConnectionTester;

  constructor(context: ExtensionContextLike, tester?: ConnectionTester) {
    this.context = context;
    this.tester = tester;
  }

  async getConnections(): Promise<StoredConnection[]> {
    const raw = this.context.globalState.get<StoredConnection[]>(CONNECTIONS_KEY, []);
    return [...raw];
  }

  async getConnectionById(id: string): Promise<StoredConnection | undefined> {
    const connections = await this.getConnections();
    return connections.find((conn) => conn.id === id);
  }

  async getConnectionWithPassword(id: string): Promise<ConnectionWithPassword | undefined> {
    const connection = await this.getConnectionById(id);
    if (!connection) {
      return undefined;
    }

    const password = (await this.context.secrets.get(this.getPasswordSecretKey(id))) ?? "";
    return { ...connection, password };
  }

  async addConnection(input: ConnectionInput): Promise<StoredConnection> {
    const connections = await this.getConnections();
    const id = this.makeId(input.name);
    const uniqueName = this.ensureUniqueName(connections, input.name);

    const connection: StoredConnection = {
      id,
      name: uniqueName,
      url: input.url,
      database: input.database,
      username: input.username,
      online: false
    };

    connections.push(connection);
    await this.context.globalState.update(CONNECTIONS_KEY, connections);
    await this.context.secrets.store(this.getPasswordSecretKey(id), input.password);

    if (!(await this.getActiveConnectionId())) {
      await this.setActiveConnection(id);
    }

    return connection;
  }

  async editConnection(
    id: string,
    updates: Partial<Pick<ConnectionInput, "name" | "url" | "database" | "username">> & { password?: string }
  ): Promise<StoredConnection | undefined> {
    const connections = await this.getConnections();
    const index = connections.findIndex((conn) => conn.id === id);
    if (index < 0) {
      return undefined;
    }

    const existing = connections[index];
    const otherConnections = connections.filter((conn) => conn.id !== id);
    const nextName = updates.name ? this.ensureUniqueName(otherConnections, updates.name) : existing.name;

    const updated: StoredConnection = {
      ...existing,
      ...updates,
      name: nextName
    };

    delete (updated as StoredConnection & { password?: string }).password;

    connections[index] = updated;
    await this.context.globalState.update(CONNECTIONS_KEY, connections);

    if (typeof updates.password === "string") {
      await this.context.secrets.store(this.getPasswordSecretKey(id), updates.password);
    }

    return updated;
  }

  async removeConnection(id: string): Promise<void> {
    const connections = await this.getConnections();
    const filtered = connections.filter((conn) => conn.id !== id);
    await this.context.globalState.update(CONNECTIONS_KEY, filtered);
    await this.context.secrets.delete(this.getPasswordSecretKey(id));

    if ((await this.getActiveConnectionId()) === id) {
      const next = filtered[0]?.id;
      await this.context.globalState.update(ACTIVE_CONNECTION_KEY, next);
    }
  }

  async getActiveConnectionId(): Promise<string | undefined> {
    return this.context.globalState.get<string>(ACTIVE_CONNECTION_KEY);
  }

  async getActiveConnection(): Promise<StoredConnection | undefined> {
    const id = await this.getActiveConnectionId();
    if (!id) {
      return undefined;
    }
    return this.getConnectionById(id);
  }

  async setActiveConnection(id: string | undefined): Promise<void> {
    await this.context.globalState.update(ACTIVE_CONNECTION_KEY, id);
  }

  async markConnectionOnline(id: string, online: boolean): Promise<void> {
    const connections = await this.getConnections();
    const idx = connections.findIndex((conn) => conn.id === id);
    if (idx < 0) {
      return;
    }

    connections[idx] = {
      ...connections[idx],
      online,
      lastConnectedAt: online ? Date.now() : connections[idx].lastConnectedAt
    };

    await this.context.globalState.update(CONNECTIONS_KEY, connections);
  }

  async testConnection(id: string): Promise<{ ok: boolean; message: string }> {
    if (!this.tester) {
      return { ok: true, message: "Connection test handler is not configured." };
    }

    const connection = await this.getConnectionWithPassword(id);
    if (!connection) {
      return { ok: false, message: "Connection not found." };
    }

    try {
      const ok = await this.tester(connection);
      await this.markConnectionOnline(id, ok);
      return ok
        ? { ok: true, message: "Connection successful." }
        : { ok: false, message: "Connection failed." };
    } catch (error) {
      await this.markConnectionOnline(id, false);
      const message = error instanceof Error ? error.message : "Unknown connection error";
      return { ok: false, message };
    }
  }

  private ensureUniqueName(connections: StoredConnection[], baseName: string): string {
    const existingNames = new Set(connections.map((conn) => conn.name));
    if (!existingNames.has(baseName)) {
      return baseName;
    }

    let counter = 2;
    while (existingNames.has(`${baseName} (${counter})`)) {
      counter += 1;
    }

    return `${baseName} (${counter})`;
  }

  private makeId(name: string): string {
    const normalized = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    return `${normalized || "connection"}-${Date.now()}`;
  }

  private getPasswordSecretKey(id: string): string {
    return `arangodb.connection.password.${id}`;
  }
}

export async function promptForConnectionInput(existing?: Partial<ConnectionInput>): Promise<ConnectionInput | undefined> {
  const name = await vscode.window.showInputBox({
    prompt: "Connection name",
    value: existing?.name ?? "Local ArangoDB",
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() ? undefined : "Connection name is required")
  });

  if (!name) {
    return undefined;
  }

  const url = await vscode.window.showInputBox({
    prompt: "Host URL",
    value: existing?.url ?? "http://localhost:8529",
    ignoreFocusOut: true,
    validateInput: (value) => (/^https?:\/\//i.test(value.trim()) ? undefined : "Use http:// or https://")
  });

  if (!url) {
    return undefined;
  }

  const database = await vscode.window.showInputBox({
    prompt: "Database name",
    value: existing?.database ?? "_system",
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() ? undefined : "Database name is required")
  });

  if (!database) {
    return undefined;
  }

  const username = await vscode.window.showInputBox({
    prompt: "Username",
    value: existing?.username ?? "root",
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() ? undefined : "Username is required")
  });

  if (!username) {
    return undefined;
  }

  const password = await vscode.window.showInputBox({
    prompt: "Password",
    password: true,
    ignoreFocusOut: true,
    value: existing?.password ?? ""
  });

  if (password === undefined) {
    return undefined;
  }

  return {
    name: name.trim(),
    url: url.trim(),
    database: database.trim(),
    username: username.trim(),
    password
  };
}
