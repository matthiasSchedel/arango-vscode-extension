import type * as vscode from "vscode";
import type { QueryHistoryEntry } from "../types";

const QUERY_HISTORY_KEY = "arangodb.queryHistory.v1";
const MAX_HISTORY = 50;

export class QueryHistoryService {
  constructor(private readonly globalState: vscode.Memento) {}

  async add(entry: Omit<QueryHistoryEntry, "id">): Promise<QueryHistoryEntry> {
    const history = await this.getAll();
    const fullEntry: QueryHistoryEntry = {
      ...entry,
      id: `${entry.timestamp}-${Math.random().toString(36).slice(2, 8)}`
    };

    history.unshift(fullEntry);
    const trimmed = history.slice(0, MAX_HISTORY);
    await this.globalState.update(QUERY_HISTORY_KEY, trimmed);
    return fullEntry;
  }

  async getAll(): Promise<QueryHistoryEntry[]> {
    return this.globalState.get<QueryHistoryEntry[]>(QUERY_HISTORY_KEY, []);
  }

  async clear(): Promise<void> {
    await this.globalState.update(QUERY_HISTORY_KEY, []);
  }

  async search(query: string): Promise<QueryHistoryEntry[]> {
    const history = await this.getAll();
    const needle = query.toLowerCase();
    return history.filter((entry) => entry.query.toLowerCase().includes(needle));
  }
}
