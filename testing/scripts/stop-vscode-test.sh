#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
META_FILE="$ROOT_DIR/testing/vscode/launch-meta.env"

if osascript -e 'application "Visual Studio Code" is running' 2>/dev/null | grep -qi "true"; then
  osascript -e 'tell application "Visual Studio Code" to quit' >/dev/null 2>&1 || true
  for _ in {1..30}; do
    if osascript -e 'application "Visual Studio Code" is running' 2>/dev/null | grep -qi "false"; then
      break
    fi
    sleep 0.5
  done
  echo "Requested VS Code app shutdown."
else
  echo "VS Code app not running."
fi

rm -f "$META_FILE"
