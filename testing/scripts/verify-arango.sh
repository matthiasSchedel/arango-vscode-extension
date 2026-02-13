#!/usr/bin/env bash
set -euo pipefail

VERSION_JSON="$(curl -fsS http://127.0.0.1:18529/_api/version)"

echo "ArangoDB health check OK"
echo "$VERSION_JSON"
