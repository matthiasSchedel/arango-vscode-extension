# Codex Prompt: ArangoDB VS Code Extension — AQL Editor & Query Runner

## Project Overview

Build a **VS Code extension** that provides a first-class ArangoDB development experience, focused on AQL (ArangoDB Query Language) editing and execution. Think of it as **the "MongoDB for VS Code" equivalent, but for ArangoDB** — connect to a database, browse collections, write and run AQL queries with syntax highlighting, autocompletion, and inline results.

ArangoDB is a multi-model database (document + graph + key-value) with ~2,500 GitHub stars and active enterprise adoption, yet has **zero quality VS Code tooling**. This extension fills that gap.

**License:** MIT (open source, free)
**Marketplace category:** Database / Other

## Tech Stack

- **Extension**: TypeScript + VS Code Extension API
- **ArangoDB Client**: `arangojs` (official JS driver, v9+)
- **Language Features**: VS Code Language Server Protocol (LSP) for AQL
- **UI Panels**: VS Code Webview API (for results table + connection manager)
- **Testing**: Vitest + @vscode/test-electron
- **Bundling**: esbuild (fast extension bundling)
- **CI**: GitHub Actions workflow included

## Core Feature Set (MVP)

### 1. Connection Manager

**Tree View in Activity Bar:**
- ArangoDB icon in the VS Code Activity Bar (left sidebar)
- Tree view showing: Connections → Databases → Collections → (Document count)
- Each connection shows: name, host, online/offline status indicator

**Connection CRUD:**
- "Add Connection" command opens a multi-step QuickPick:
  1. Connection name (free text)
  2. Host URL (default: `http://localhost:8529`)
  3. Database name (default: `_system`)
  4. Authentication: username + password
- Connections stored in VS Code `globalState` (persisted across sessions)
- "Edit Connection" and "Remove Connection" via right-click context menu
- "Test Connection" button that pings the server and shows success/failure

**Connection status:**
- Auto-connect on VS Code startup (if "auto-connect" is enabled in settings)
- Status bar item showing current active connection + database
- Quick-switch between connections via status bar click

### 2. Collection Browser

**Tree View (nested under each database):**
- Lists all collections with icons:
  - 📄 Document collections
  - 📊 Edge collections
  - ⚙️ System collections (prefixed with `_`, collapsed by default)
- Each collection shows document count badge
- Click collection → opens a "Preview" tab with first 20 documents as a read-only JSON table

**Context Menu Actions:**
- "Query This Collection" → opens new `.aql` file with `FOR doc IN collectionName RETURN doc` pre-filled
- "View Indexes" → shows indexes in output panel
- "Collection Properties" → shows shard count, replication factor, etc. in a notification or panel
- "Insert Document" → opens empty JSON editor, saves on Ctrl+S
- "Truncate Collection" → confirmation dialog, then truncates
- "Drop Collection" → double confirmation ("Type collection name to confirm")

### 3. AQL Editor (Core Feature)

**File Association:**
- `.aql` file extension registered with custom language ID `aql`
- Syntax highlighting via TextMate grammar for AQL:
  - Keywords: `FOR`, `RETURN`, `FILTER`, `SORT`, `LIMIT`, `LET`, `COLLECT`, `INSERT`, `UPDATE`, `REPLACE`, `REMOVE`, `UPSERT`, `WITH`, `INTO`, `IN`, `OUTBOUND`, `INBOUND`, `ANY`, `ALL`, `NONE`, `AGGREGATE`, `LIKE`, `NOT`, `AND`, `OR`, `GRAPH`, `SHORTEST_PATH`, `K_SHORTEST_PATHS`, `K_PATHS`, `ALL_SHORTEST_PATHS`, `PRUNE`, `OPTIONS`, `DISTINCT`, `WINDOW`
  - Built-in functions: `LENGTH()`, `CONCAT()`, `DOCUMENT()`, `FIRST()`, `LAST()`, `PUSH()`, `DATE_NOW()`, `TO_NUMBER()`, `TO_STRING()`, etc. (full list from ArangoDB docs)
  - Data types: `null`, `true`, `false`, numbers, strings (single + double quotes)
  - Comments: `//` line comments, `/* */` block comments
  - Bind parameters: `@paramName`, `@@collectionParam`
  - Template strings with backticks

**Autocompletion (IntelliSense):**
- Collection names from active connection (triggered after `IN `, `INTO `, etc.)
- AQL keywords (context-aware: suggest `RETURN` after `FOR`)
- Built-in function names with signature snippets
- Bind parameter names (if a bind params file exists alongside the `.aql` file)
- Document attribute names: after `doc.` suggest attributes from a sample of documents in the referenced collection

**Query Execution:**
- **Run Query**: Keybinding `Ctrl+Enter` / `Cmd+Enter` runs the current `.aql` file or selection
- **Run Selected**: If text is selected, run only the selection
- **Explain Query**: `Ctrl+Shift+E` shows the execution plan (calls ArangoDB explain endpoint)
- **Bind Parameters**: If a file `filename.aqlparams.json` exists next to `filename.aql`, it's loaded as bind variables. If bind params are referenced but no file exists, prompt user to create one.

**Results Display:**
- Results shown in a **Webview panel** (split right) with:
  - Tab: **Table View** — paginated table with sortable columns, auto-detected from result shape
  - Tab: **JSON View** — raw JSON with syntax highlighting and folding
  - Tab: **Execution Stats** — execution time, scanned/filtered docs, writes, peak memory
  - Tab: **Explain Plan** — visual representation of the query execution plan
- "Export Results" button → saves as `.json` or `.csv`
- Result count + execution time in status bar after each query
- Query history: last 50 queries stored in `globalState`, accessible via command palette "ArangoDB: Query History"

### 4. AQL Language Server

Implement a lightweight language server providing:

**Diagnostics (real-time):**
- Syntax validation via ArangoDB's parse endpoint (`POST /_api/query`)
- Debounced (300ms after last keystroke) to avoid excessive API calls
- Underline errors with red squiggles, show error message on hover

**Hover Information:**
- Hover over AQL function → show function signature + brief description
- Hover over collection name → show document count and collection type
- Hover over bind parameter → show current value from params file

**Go to Definition:**
- Click on a collection name → navigate to collection in the tree view
- Click on a variable name (`LET x = ...`) → jump to definition

**Code Actions:**
- "Wrap in subquery" for selected expressions
- "Extract to LET variable" for repeated expressions

### 5. Settings & Configuration

```json
{
  "arangodb.connections": [],
  "arangodb.autoConnect": true,
  "arangodb.defaultDatabase": "_system",
  "arangodb.queryTimeout": 30000,
  "arangodb.maxResults": 1000,
  "arangodb.validateOnType": true,
  "arangodb.showSystemCollections": false,
  "arangodb.resultPanelPosition": "beside"
}
```

## File Structure

```
arangodb-vscode/
├── package.json                    # Extension manifest + contributes
├── tsconfig.json
├── esbuild.config.mjs             # Bundle config
├── .vscodeignore
├── .github/
│   └── workflows/
│       └── ci.yml                 # Build + test + publish
├── CHANGELOG.md
├── README.md                      # Marketplace README with screenshots
├── LICENSE                        # MIT
├── media/
│   ├── icon.png                   # Extension icon (128x128)
│   ├── arango-dark.svg            # Tree view icons (dark theme)
│   ├── arango-light.svg           # Tree view icons (light theme)
│   ├── collection-document.svg
│   ├── collection-edge.svg
│   └── collection-system.svg
├── syntaxes/
│   └── aql.tmLanguage.json        # TextMate grammar for AQL
├── language-configuration.json     # Brackets, comments, auto-closing
├── snippets/
│   └── aql.json                   # AQL code snippets
├── src/
│   ├── extension.ts               # activate() + deactivate()
│   ├── connectionManager.ts       # CRUD connections, store in globalState
│   ├── treeView/
│   │   ├── connectionTreeProvider.ts  # TreeDataProvider implementation
│   │   ├── treeItems.ts              # Connection, Database, Collection tree items
│   │   └── collectionPreview.ts      # Quick document preview
│   ├── editor/
│   │   ├── aqlCompletionProvider.ts   # IntelliSense
│   │   ├── aqlHoverProvider.ts        # Hover info
│   │   ├── aqlDiagnostics.ts          # Real-time validation
│   │   ├── aqlDefinitionProvider.ts   # Go to definition
│   │   └── aqlCodeActions.ts          # Quick fixes
│   ├── query/
│   │   ├── queryRunner.ts             # Execute AQL, handle results
│   │   ├── queryHistory.ts            # Store + recall past queries
│   │   ├── bindParameters.ts          # Load/manage bind params
│   │   └── explainQuery.ts            # Execution plan
│   ├── results/
│   │   ├── resultsPanel.ts            # Webview panel manager
│   │   ├── resultsWebview.html        # HTML template for results
│   │   ├── resultsWebview.css
│   │   └── resultsWebview.js          # Client-side table rendering
│   ├── db/
│   │   ├── arangoClient.ts            # arangojs wrapper, connection pooling
│   │   └── schemaIntrospection.ts     # Fetch collection schemas, indexes
│   ├── utils/
│   │   ├── aqlFunctions.ts            # Registry of all AQL built-in functions + signatures
│   │   └── aqlKeywords.ts             # AQL keyword list
│   └── types/
│       └── index.ts
├── tests/
│   ├── unit/
│   │   ├── connectionManager.test.ts
│   │   ├── aqlCompletionProvider.test.ts
│   │   ├── aqlHoverProvider.test.ts
│   │   ├── aqlDiagnostics.test.ts
│   │   ├── queryRunner.test.ts
│   │   ├── queryHistory.test.ts
│   │   ├── bindParameters.test.ts
│   │   ├── treeProvider.test.ts
│   │   ├── aqlGrammar.test.ts
│   │   └── schemaIntrospection.test.ts
│   ├── integration/
│   │   ├── connectionFlow.test.ts
│   │   ├── queryExecution.test.ts
│   │   ├── collectionBrowsing.test.ts
│   │   └── resultsPanelRendering.test.ts
│   ├── e2e/
│   │   ├── fullWorkflow.test.ts
│   │   ├── multiConnection.test.ts
│   │   └── errorHandling.test.ts
│   └── fixtures/
│       ├── sampleDocuments.json
│       ├── sampleEdges.json
│       ├── sampleQueryResults.json
│       ├── sampleExplainPlan.json
│       └── sampleCollections.json
```

## Testing Specification

### Unit Tests

**Connection Manager (`connectionManager.test.ts`):**
- Add connection → stored in globalState
- Edit connection → updates existing entry
- Remove connection → deletes from globalState
- Test connection → calls ArangoDB version endpoint
- Test connection with wrong credentials → returns auth error
- Test connection with unreachable host → returns connection error with timeout
- Duplicate connection names → appends suffix
- Connection password is stored (not in plaintext in settings.json — use VS Code SecretStorage API)

**AQL Completion Provider (`aqlCompletionProvider.test.ts`):**
- After `FOR doc IN ` → suggest collection names
- After `FILTER doc.` → suggest document attributes
- Typing `RE` → suggest `RETURN`, `REPLACE`, `REMOVE`
- Inside function call → suggest function parameter names
- After `COLLECT` → suggest `INTO`, `AGGREGATE`, `WITH COUNT`
- After `SORT` → suggest `ASC`, `DESC`
- After `FOR v, e, p IN` → suggest `OUTBOUND`, `INBOUND`, `ANY`
- Empty file → suggest `FOR`, `LET`, `RETURN`
- Inside string literal → no keyword suggestions
- Inside comment → no suggestions
- `@` typed → suggest bind parameter names from params file

**AQL Hover Provider (`aqlHoverProvider.test.ts`):**
- Hover on `LENGTH` → shows `LENGTH(anyArray) → number` + description
- Hover on collection name → shows collection type + count
- Hover on keyword → shows AQL keyword docs
- Hover on bind param → shows current value
- Hover on variable → shows inferred type from LET binding
- Hover on unknown token → shows nothing

**AQL Diagnostics (`aqlDiagnostics.test.ts`):**
- Valid AQL → no diagnostics
- Missing `RETURN` in FOR loop → error at correct position
- Unknown function name → error
- Syntax error (unclosed string) → error with position
- Bind parameter used but not provided → warning
- Debounce: rapid changes → only one validation call

**Query Runner (`queryRunner.test.ts`):**
- Simple query → returns results array
- Query with bind params → substitutes correctly
- Write query (INSERT) → returns write stats
- Query timeout → returns timeout error
- Query with cursor (large result) → paginates automatically
- Empty result → returns empty array (not error)
- Query error → returns ArangoDB error message + code

**Query History (`queryHistory.test.ts`):**
- Execute query → added to history
- History limited to 50 entries (FIFO)
- History entry includes: query text, timestamp, execution time, result count
- Clear history → empties storage
- Search history → filters by text

**Bind Parameters (`bindParameters.test.ts`):**
- `.aqlparams.json` exists → loads params
- File missing → returns empty object
- Invalid JSON → shows error notification
- File changed → reloads on next query
- Nested objects in params → serialized correctly

**Tree Provider (`treeProvider.test.ts`):**
- Connected → shows databases
- Database expanded → shows collections
- Collection shows correct icon (document vs edge)
- System collections hidden when setting is false
- System collections shown when setting is true
- Disconnected → shows "Connect" action
- Refresh → fetches fresh data

**AQL Grammar (`aqlGrammar.test.ts`):**
- Keywords highlighted as `keyword.control.aql`
- Strings highlighted as `string.quoted.aql`
- Numbers highlighted as `constant.numeric.aql`
- Comments highlighted as `comment.line.aql` / `comment.block.aql`
- Functions highlighted as `support.function.aql`
- Bind params highlighted as `variable.parameter.aql`
- Operators highlighted correctly

**Schema Introspection (`schemaIntrospection.test.ts`):**
- Fetches all collections for a database
- Fetches sample documents (limit 10) to infer schema
- Detects common attributes across documents
- Fetches indexes for a collection
- Handles empty collection gracefully

### Integration Tests (require running ArangoDB instance)

**Connection Flow (`connectionFlow.test.ts`):**
- Add connection → test connection → connects successfully
- Connection appears in tree view
- Switch database → tree refreshes
- Disconnect → tree shows offline state
- Reconnect → tree restores

**Query Execution (`queryExecution.test.ts`):**
- Open `.aql` file → Run with Ctrl+Enter → results panel opens
- Results panel shows table view with correct columns
- Switch to JSON view → shows raw JSON
- Switch to Stats tab → shows execution time
- Run explain → shows execution plan
- Run query with error → error shown in results panel

**Collection Browsing (`collectionBrowsing.test.ts`):**
- Click collection in tree → preview opens with documents
- "Query This Collection" → opens `.aql` file with template
- "View Indexes" → shows index list
- Insert document → document appears in collection
- Truncate → collection becomes empty (after confirmation)

**Results Panel Rendering (`resultsPanelRendering.test.ts`):**
- Large result set (1000 docs) → table paginates
- Nested JSON objects → expandable in table cells
- Export as JSON → valid JSON file created
- Export as CSV → valid CSV with headers
- Array results → renders correctly
- Scalar result (e.g., `RETURN 42`) → displays single value

### E2E Tests (full VS Code instance via @vscode/test-electron)

**Full Workflow (`fullWorkflow.test.ts`):**
1. Activate extension
2. Add connection to local ArangoDB
3. Verify tree view populates
4. Create new `.aql` file
5. Write `FOR doc IN _users RETURN doc`
6. Execute with keybinding
7. Verify results panel opens with data
8. Verify syntax highlighting is active
9. Verify completions work after `FOR x IN `

**Multi-Connection (`multiConnection.test.ts`):**
1. Add two connections (different databases)
2. Switch active connection
3. Verify tree view updates
4. Run query on each → results from correct database
5. Remove one connection → tree updates

**Error Handling (`errorHandling.test.ts`):**
1. Query with syntax error → red squiggles + error in results
2. Connection lost mid-query → user-friendly error
3. Invalid bind params JSON → notification with "Fix" action
4. Timeout on long query → cancel option shown

## package.json Contributes (Key Parts)

```json
{
  "contributes": {
    "languages": [{
      "id": "aql",
      "extensions": [".aql"],
      "aliases": ["AQL", "ArangoDB Query Language"],
      "configuration": "./language-configuration.json"
    }],
    "grammars": [{
      "language": "aql",
      "scopeName": "source.aql",
      "path": "./syntaxes/aql.tmLanguage.json"
    }],
    "snippets": [{
      "language": "aql",
      "path": "./snippets/aql.json"
    }],
    "viewsContainers": {
      "activitybar": [{
        "id": "arangodb-explorer",
        "title": "ArangoDB",
        "icon": "media/arango-dark.svg"
      }]
    },
    "views": {
      "arangodb-explorer": [{
        "id": "arangodb-connections",
        "name": "Connections"
      }]
    },
    "commands": [
      { "command": "arangodb.addConnection", "title": "ArangoDB: Add Connection" },
      { "command": "arangodb.removeConnection", "title": "ArangoDB: Remove Connection" },
      { "command": "arangodb.testConnection", "title": "ArangoDB: Test Connection" },
      { "command": "arangodb.runQuery", "title": "ArangoDB: Run Query" },
      { "command": "arangodb.explainQuery", "title": "ArangoDB: Explain Query" },
      { "command": "arangodb.queryHistory", "title": "ArangoDB: Query History" },
      { "command": "arangodb.refreshConnections", "title": "ArangoDB: Refresh" }
    ],
    "keybindings": [
      { "command": "arangodb.runQuery", "key": "ctrl+enter", "mac": "cmd+enter", "when": "editorLangId == aql" },
      { "command": "arangodb.explainQuery", "key": "ctrl+shift+e", "mac": "cmd+shift+e", "when": "editorLangId == aql" }
    ],
    "menus": {
      "view/item/context": [
        { "command": "arangodb.removeConnection", "when": "viewItem == connection" },
        { "command": "arangodb.queryCollection", "when": "viewItem == collection" }
      ]
    },
    "configuration": {
      "title": "ArangoDB",
      "properties": {
        "arangodb.autoConnect": { "type": "boolean", "default": true },
        "arangodb.queryTimeout": { "type": "number", "default": 30000 },
        "arangodb.maxResults": { "type": "number", "default": 1000 },
        "arangodb.validateOnType": { "type": "boolean", "default": true },
        "arangodb.showSystemCollections": { "type": "boolean", "default": false },
        "arangodb.resultPanelPosition": { "type": "string", "enum": ["beside", "below"], "default": "beside" }
      }
    }
  }
}
```

## AQL Snippets (snippets/aql.json)

Include at minimum:
- `for` → `FOR doc IN ${1:collection}\n\tRETURN doc`
- `forf` → `FOR doc IN ${1:collection}\n\tFILTER doc.${2:attribute} == ${3:value}\n\tRETURN doc`
- `insert` → `INSERT ${1:document} INTO ${2:collection}`
- `update` → `UPDATE ${1:key} WITH ${2:document} IN ${3:collection}`
- `replace` → `REPLACE ${1:key} WITH ${2:document} IN ${3:collection}`
- `remove` → `REMOVE ${1:key} IN ${2:collection}`
- `upsert` → `UPSERT ${1:searchExpression} INSERT ${2:insertExpression} UPDATE ${3:updateExpression} IN ${4:collection}`
- `graph` → `FOR v, e, p IN 1..${1:maxDepth} ${2|OUTBOUND,INBOUND,ANY|} ${3:startVertex} GRAPH '${4:graphName}'\n\tRETURN v`
- `collect` → `COLLECT ${1:variable} = ${2:expression}`
- `let` → `LET ${1:variable} = ${2:expression}`
- `agg` → `COLLECT ${1:group} = ${2:expression}\n\tAGGREGATE ${3:aggVar} = ${4|COUNT,SUM,MIN,MAX,AVG|}(${5:expression})\n\tRETURN { ${1}, ${3} }`

## Important Implementation Notes

1. **Security**: Store connection passwords using VS Code's `SecretStorage` API (`context.secrets`), NOT in `globalState` or settings.json. This ensures passwords are stored in the OS keychain.

2. **arangojs usage**: Use `arangojs` v9+ which supports connection pooling and automatic failover. Create one `Database` instance per connection and reuse it.

3. **Webview security**: Results webview must use Content Security Policy. Only allow scripts from the extension itself. Use message passing between extension and webview.

4. **Performance**: 
   - Debounce diagnostics validation (300ms)
   - Cache collection lists and schema introspection (TTL: 60s)
   - Paginate large results (cursor-based)
   - Lazy-load tree view children

5. **Graceful degradation**: If connection is lost, the extension should still work for syntax highlighting, completions for keywords/functions, and snippets. Only features requiring a live connection should show "Not connected" states.

6. **Marketplace README**: Include GIF screenshots showing: (a) connecting to ArangoDB, (b) writing AQL with autocomplete, (c) running a query and seeing results. These are critical for marketplace conversion.

7. **Telemetry**: Include opt-in, anonymous usage telemetry (extension activated, query run, features used) via `@vscode/extension-telemetry`. Respect VS Code's telemetry settings. This data will inform future feature development and help validate business potential.

## Acceptance Criteria

- [ ] Extension activates without errors
- [ ] Can add, edit, test, and remove connections
- [ ] Tree view shows databases → collections hierarchy
- [ ] `.aql` files have syntax highlighting for all AQL constructs
- [ ] Autocomplete works for keywords, functions, collection names, and attributes
- [ ] `Ctrl+Enter` runs the current query and shows results in a webview panel
- [ ] Results panel has working Table, JSON, and Stats views
- [ ] Export to JSON and CSV works
- [ ] Bind parameters load from `.aqlparams.json` file
- [ ] Real-time diagnostics show AQL syntax errors
- [ ] Query history stores and recalls past queries
- [ ] Explain query shows execution plan
- [ ] Collection context menu actions work (query, indexes, truncate, drop)
- [ ] Extension works with ArangoDB 3.10+ and 3.11+
- [ ] All unit tests pass
- [ ] All integration tests pass (with ArangoDB Docker container)
- [ ] E2E tests pass in VS Code test runner
- [ ] Extension bundles to < 2MB
- [ ] No TypeScript errors
- [ ] Extension loads in < 500ms
