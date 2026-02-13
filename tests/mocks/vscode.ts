export class Disposable {
  constructor(private readonly fn: () => void = () => {}) {}
  dispose(): void {
    this.fn();
  }
}

export class EventEmitter<T> {
  private listeners: Array<(value: T) => void> = [];
  event = (listener: (value: T) => void): Disposable => {
    this.listeners.push(listener);
    return new Disposable(() => {
      this.listeners = this.listeners.filter((entry) => entry !== listener);
    });
  };
  fire(value: T): void {
    this.listeners.forEach((listener) => listener(value));
  }
  dispose(): void {
    this.listeners = [];
  }
}

export class Position {
  constructor(public readonly line: number, public readonly character: number) {}
}

export class Range {
  public readonly start: Position;
  public readonly end: Position;

  constructor(startLine: number | Position, startCharacter: number | Position, endLine?: number, endCharacter?: number) {
    if (startLine instanceof Position && startCharacter instanceof Position) {
      this.start = startLine;
      this.end = startCharacter;
      return;
    }

    this.start = new Position(startLine as number, startCharacter as number);
    this.end = new Position(endLine ?? (startLine as number), endCharacter ?? (startCharacter as number));
  }
}

export enum DiagnosticSeverity {
  Error = 0,
  Warning = 1,
  Information = 2,
  Hint = 3
}

export class Diagnostic {
  constructor(public readonly range: Range, public readonly message: string, public readonly severity: DiagnosticSeverity) {}
}

export enum CompletionItemKind {
  Text,
  Method,
  Function,
  Constructor,
  Field,
  Variable,
  Class,
  Interface,
  Module,
  Property,
  Unit,
  Value,
  Enum,
  Keyword,
  Snippet,
  Color,
  File,
  Reference,
  Folder,
  EnumMember,
  Constant,
  Struct
}

export class CompletionItem {
  insertText?: string | SnippetString;
  detail?: string;
  constructor(public readonly label: string, public readonly kind: CompletionItemKind = CompletionItemKind.Text) {}
}

export class SnippetString {
  constructor(public readonly value: string) {}
}

export class MarkdownString {
  constructor(public readonly value: string) {}
}

export class Hover {
  constructor(public readonly contents: MarkdownString) {}
}

export class Location {
  constructor(public readonly uri: Uri, public readonly position: Position) {}
}

export class WorkspaceEdit {
  replace(): void {}
  insert(): void {}
}

export enum TreeItemCollapsibleState {
  None = 0,
  Collapsed = 1,
  Expanded = 2
}

export class ThemeIcon {
  constructor(public readonly id: string) {}
}

export class TreeItem {
  description?: string;
  contextValue?: string;
  iconPath?: unknown;
  command?: unknown;
  constructor(public readonly label: string, public readonly collapsibleState: TreeItemCollapsibleState = TreeItemCollapsibleState.None) {}
}

export class CodeAction {
  edit?: WorkspaceEdit;
  constructor(public readonly title: string, public readonly kind?: string) {}
}

export const CodeActionKind = {
  RefactorExtract: "refactor.extract"
};

export class Uri {
  private constructor(public readonly fsPath: string) {}
  static file(fsPath: string): Uri {
    return new Uri(fsPath);
  }
  static parse(value: string): Uri {
    return new Uri(value.replace(/^untitled:/, ""));
  }
  static joinPath(base: Uri, ...paths: string[]): Uri {
    return new Uri([base.fsPath, ...paths].join("/"));
  }
  toString(): string {
    return this.fsPath;
  }
}

export enum ViewColumn {
  One = 1,
  Two = 2,
  Beside = 2
}

export enum StatusBarAlignment {
  Left = 1,
  Right = 2
}

export const env = {
  isTelemetryEnabled: true
};

const configuration = new Map<string, unknown>();

export const workspace = {
  workspaceFolders: undefined as Array<{ uri: Uri }> | undefined,
  getConfiguration: (_section?: string) => ({
    get: <T>(key: string, fallback: T): T => (configuration.has(key) ? (configuration.get(key) as T) : fallback)
  }),
  __setConfiguration(key: string, value: unknown): void {
    configuration.set(key, value);
  },
  onDidCloseTextDocument: () => new Disposable(),
  onDidChangeTextDocument: () => new Disposable(),
  onDidSaveTextDocument: () => new Disposable(),
  onDidChangeConfiguration: () => new Disposable(),
  openTextDocument: async (input: { language?: string; content?: string } | Uri) => {
    if (input instanceof Uri) {
      return {
        uri: input,
        languageId: "json",
        getText: () => "{}"
      };
    }

    return {
      uri: Uri.parse("untitled:test"),
      languageId: input.language ?? "plaintext",
      getText: () => input.content ?? ""
    };
  }
};

const messages: string[] = [];

export const window = {
  activeTextEditor: undefined as unknown,
  __messages: messages,
  showInputBox: async () => undefined as string | undefined,
  showQuickPick: async () => undefined as unknown,
  showWarningMessage: async (...args: unknown[]) => args[1] as string | undefined,
  showInformationMessage: async (message: string) => {
    messages.push(message);
    return undefined;
  },
  showErrorMessage: async (message: string) => {
    messages.push(message);
    return undefined;
  },
  showTextDocument: async () => ({
    edit: async () => true
  }),
  createOutputChannel: () => ({
    clear: () => undefined,
    appendLine: () => undefined,
    show: () => undefined,
    dispose: () => undefined
  }),
  createStatusBarItem: () => ({
    text: "",
    tooltip: "",
    command: "",
    show: () => undefined,
    dispose: () => undefined
  }),
  setStatusBarMessage: () => new Disposable(),
  createTreeView: () => ({ dispose: () => undefined }),
  createWebviewPanel: () => ({
    webview: {
      cspSource: "vscode-resource:",
      html: "",
      asWebviewUri: (uri: Uri) => uri,
      postMessage: () => undefined,
      onDidReceiveMessage: () => new Disposable()
    },
    reveal: () => undefined,
    onDidDispose: () => new Disposable()
  }),
  showSaveDialog: async () => undefined
};

export const commands = {
  registerCommand: () => new Disposable()
};

const collections = new Map<string, Diagnostic[]>();

export const languages = {
  createDiagnosticCollection: () => ({
    set: (uri: Uri, diagnostics: Diagnostic[]) => collections.set(uri.toString(), diagnostics),
    get: (uri: Uri) => collections.get(uri.toString()) ?? [],
    delete: (uri: Uri) => collections.delete(uri.toString()),
    dispose: () => collections.clear()
  }),
  registerCompletionItemProvider: () => new Disposable(),
  registerHoverProvider: () => new Disposable(),
  registerDefinitionProvider: () => new Disposable(),
  registerCodeActionsProvider: () => new Disposable()
};

export const extensions = {
  getExtension: () => undefined
};

export const Selection = class {
  constructor(public readonly start: Position, public readonly end: Position, public readonly isEmpty = false) {}
};
