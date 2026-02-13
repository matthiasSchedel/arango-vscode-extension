# Testing Harness

This folder provides a local test environment for the ArangoDB VS Code extension.

## ArangoDB demo server

- Start: `testing/scripts/start-arango.sh`
- Verify: `testing/scripts/verify-arango.sh`
- Stop: `testing/scripts/stop-arango.sh`

Server endpoint: `http://127.0.0.1:18529` (auth disabled for local demo use).

## Isolated VS Code test instance

- Start: `testing/scripts/start-vscode-test.sh`
- Verify: `testing/scripts/verify-vscode.sh`
- Stop: `testing/scripts/stop-vscode-test.sh`

The VS Code test profile uses:
- user data dir: `testing/vscode/user-data`
- extensions dir: `testing/vscode/extensions`
- logs: `testing/vscode/vscode.log`
