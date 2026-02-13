#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
VSCODE_DIR="$ROOT_DIR/testing/vscode"
USER_DATA_DIR="$VSCODE_DIR/user-data"
EXT_DIR="$VSCODE_DIR/extensions"
LOG_FILE="$VSCODE_DIR/vscode.log"
META_FILE="$VSCODE_DIR/launch-meta.env"
DIST_ENTRY="$ROOT_DIR/dist/extension.js"

mkdir -p "$USER_DATA_DIR" "$EXT_DIR"

if [[ ! -f "$DIST_ENTRY" ]]; then
  echo "dist bundle missing; building extension..."
  (cd "$ROOT_DIR" && npm run build)
fi

if command -v code >/dev/null 2>&1; then
  CODE_BIN="$(command -v code)"
elif command -v code-insiders >/dev/null 2>&1; then
  CODE_BIN="$(command -v code-insiders)"
else
  echo "No VS Code CLI found (code/code-insiders)." >&2
  exit 1
fi

"$CODE_BIN" \
  --new-window \
  --user-data-dir "$USER_DATA_DIR" \
  --extensions-dir "$EXT_DIR" \
  --extensionDevelopmentPath "$ROOT_DIR" \
  "$ROOT_DIR" \
  >"$LOG_FILE" 2>&1 || true

sleep 2

{
  echo "USER_DATA_DIR=$USER_DATA_DIR"
  echo "EXT_DIR=$EXT_DIR"
  echo "LOG_FILE=$LOG_FILE"
  echo "LAUNCHED_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
} > "$META_FILE"

if osascript -e 'application "Visual Studio Code" is running' 2>/dev/null | grep -qi "true"; then
  echo "VS Code test instance launch command executed and app is running."
  echo "Log: $LOG_FILE"
else
  echo "Launch command executed, but VS Code app is not detected as running." >&2
  echo "Check log: $LOG_FILE" >&2
  exit 1
fi
