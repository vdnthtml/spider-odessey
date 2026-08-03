#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API="$ROOT/apps/api"
unset PYTHONPATH PYTHONHOME
if [[ ! -x "$API/.venv/bin/python" ]]; then
  /opt/homebrew/bin/python3.11 -m venv "$API/.venv"
  "$API/.venv/bin/python" -m pip install --upgrade pip
  env -u PYTHONPATH "$API/.venv/bin/pip" install -r "$API/requirements.lock"
  env -u PYTHONPATH "$API/.venv/bin/pip" install --no-deps -e "$API"
fi
RAPID_MODE=FIXTURE RAPID_DB="$API/data/rapid-demo.sqlite3" "$API/.venv/bin/python" "$ROOT/scripts/reset_rapid_demo.py"
