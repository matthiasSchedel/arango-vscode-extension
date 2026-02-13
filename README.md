# ArangoDB for VS Code

ArangoDB extension for VS Code focused on AQL authoring and execution.

## Features

- Connection manager with secure credential storage
- Connection/database/collection tree view
- AQL language support (`.aql`) with syntax highlighting and snippets
- IntelliSense for keywords, functions, collections, attributes, and bind parameters
- Query execution and explain with a results webview
- Query history and result export (JSON/CSV)
- Real-time diagnostics via ArangoDB query parser

## Marketplace Visuals

Add GIFs before publishing:

1. Connect to ArangoDB
2. Authoring AQL with autocomplete
3. Running a query and viewing table/JSON/stats

## Development

```bash
npm install
npm run build
npm run test:unit
```

## Settings

- `arangodb.autoConnect`
- `arangodb.defaultDatabase`
- `arangodb.queryTimeout`
- `arangodb.maxResults`
- `arangodb.validateOnType`
- `arangodb.showSystemCollections`
- `arangodb.resultPanelPosition`
