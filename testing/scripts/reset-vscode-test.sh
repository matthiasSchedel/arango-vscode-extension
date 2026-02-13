#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
VSCODE_DIR="$ROOT_DIR/testing/vscode"

"$SCRIPT_DIR/stop-vscode-test.sh" || true

rm -rf "$VSCODE_DIR/user-data" "$VSCODE_DIR/extensions" "$VSCODE_DIR/vscode.log" "$VSCODE_DIR/launch-meta.env" "$VSCODE_DIR/vscode.pid"
mkdir -p "$VSCODE_DIR"
touch "$VSCODE_DIR/.gitkeep"

echo "Reset isolated VS Code test profile at $VSCODE_DIR"
