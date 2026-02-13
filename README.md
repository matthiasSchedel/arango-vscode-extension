# ArangoDB for VS Code

ArangoDB extension for VS Code focused on AQL authoring and execution.

[![CI](https://img.shields.io/github/actions/workflow/status/matthiasSchedel/arango-vscode-extension/ci.yml?branch=master&label=CI)](https://github.com/matthiasSchedel/arango-vscode-extension/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Issues](https://img.shields.io/github/issues/matthiasSchedel/arango-vscode-extension)](https://github.com/matthiasSchedel/arango-vscode-extension/issues)
[![Pull Requests](https://img.shields.io/github/issues-pr/matthiasSchedel/arango-vscode-extension)](https://github.com/matthiasSchedel/arango-vscode-extension/pulls)
[![Last Commit](https://img.shields.io/github/last-commit/matthiasSchedel/arango-vscode-extension)](https://github.com/matthiasSchedel/arango-vscode-extension/commits/master)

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

## Open Source

- Contributing guide: `CONTRIBUTING.md`
- Code of Conduct: `CODE_OF_CONDUCT.md`
- Security policy: `SECURITY.md`
