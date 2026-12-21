#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  npm install
  npx playwright install chromium
fi
node autofill.mjs "$@"
