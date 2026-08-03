#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API="$ROOT/apps/api"
UI="$ROOT/apps/operator-ui"
unset PYTHONPATH PYTHONHOME
if [[ ! -x "$API/.venv/bin/python" ]]; then
  /opt/homebrew/bin/python3.11 -m venv "$API/.venv"
  "$API/.venv/bin/python" -m pip install --upgrade pip
  env -u PYTHONPATH "$API/.venv/bin/pip" install -r "$API/requirements.lock"
  env -u PYTHONPATH "$API/.venv/bin/pip" install --no-deps -e "$API"
fi
if [[ ! -d "$UI/node_modules" ]]; then
  (cd "$UI" && npm ci --ignore-scripts)
fi
(cd "$UI" && npm run build -- --emptyOutDir)
RAPID_MODE=FIXTURE RAPID_DB="$API/data/rapid-demo.sqlite3" "$API/.venv/bin/python" "$ROOT/scripts/reset_rapid_demo.py"
PORT="${RAPID_PORT:-8765}"
printf '\nRevenue Leak Recovery — FIXTURE DEMO — NO LIVE SYSTEMS\n'
printf 'Local URL: http://127.0.0.1:%s\n' "$PORT"
printf 'Shutdown: press Ctrl-C once. No background child process is retained.\n\n'
cd "$ROOT"
exec env RAPID_MODE=FIXTURE RAPID_DB="$API/data/rapid-demo.sqlite3" RAPID_UI_DIST="$UI/dist" "$API/.venv/bin/uvicorn" revenue_leak_demo.api:app --app-dir "$API/src" --host 127.0.0.1 --port "$PORT"
