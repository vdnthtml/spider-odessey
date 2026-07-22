# Organic Authority backend

Fixture-only FastAPI/Pydantic/SQLite service for OA1.

## Run

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -e '.[dev]'
FIXTURE_MODE_ONLY=1 OA_DB_PATH=/tmp/organic-authority.sqlite \
  .venv/bin/uvicorn app.main:app_from_environment --factory --host 127.0.0.1 --port 8000
```

Startup fails closed unless `FIXTURE_MODE_ONLY=1`.

## Verify

```bash
.venv/bin/ruff format --check app tests
.venv/bin/ruff check app tests
.venv/bin/mypy app
.venv/bin/python -m pytest tests -q
```

The process installs a socket-level outbound-network deny guard. The API exposes fixture reads, deterministic runs, previews, named local decisions, dry-run receipts, fixture metrics, and blocked connector status. There are no connect, execute, publish, submit, or secret-management routes.
