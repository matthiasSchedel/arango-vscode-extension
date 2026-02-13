#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
META_FILE="$ROOT_DIR/testing/vscode/launch-meta.env"
LOG_FILE="$ROOT_DIR/testing/vscode/vscode.log"
USER_DATA_DIR="$ROOT_DIR/testing/vscode/user-data"
EXT_DIR="$ROOT_DIR/testing/vscode/extensions"

if [[ ! -f "$META_FILE" ]]; then
  echo "No launch metadata found. Start VS Code test instance first." >&2
  exit 1
fi

if osascript -e 'application "Visual Studio Code" is running' 2>/dev/null | grep -qi "true"; then
  echo "VS Code app is running."
else
  echo "VS Code app is not running." >&2
  exit 1
fi

if [[ -d "$USER_DATA_DIR" ]]; then
  echo "Isolated user data dir exists: $USER_DATA_DIR"
else
  echo "Isolated user data dir missing: $USER_DATA_DIR" >&2
  exit 1
fi

if [[ -d "$EXT_DIR" ]]; then
  echo "Isolated extensions dir exists: $EXT_DIR"
else
  echo "Isolated extensions dir missing: $EXT_DIR" >&2
  exit 1
fi

if [[ -f "$LOG_FILE" ]]; then
  echo "Recent log output:"
  tail -n 20 "$LOG_FILE" || true
fi
