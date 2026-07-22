# Fixture-only Demand Intelligence API

Deterministic FastAPI/Pydantic/SQLite implementation of the Sherlock movement, Moriarty pain, overlap, human-decision, and receipt contracts in `demand-intelligence.v1-draft`.

## Safety boundary

The process refuses to start unless `FIXTURE_MODE_ONLY=1`. The application contains no live connector or external-write path. Every run receipt reports zero external reads and zero external writes.

## Setup

From `backend/`:

```bash
python3 -m venv .venv
./.venv/bin/pip install -e '.[dev]'
```

## Run

```bash
FIXTURE_MODE_ONLY=1 ./.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
```

- Health: <http://127.0.0.1:8000/api/v1/health>
- OpenAPI: <http://127.0.0.1:8000/api/docs>

Start the canonical fixture pack:

```bash
curl -sS -X POST http://127.0.0.1:8000/api/v1/runs \
  -H 'Content-Type: application/json' \
  -d '{"fixture_pack":"FX-ALL","idempotency_key":"local-review-v1"}'
```

## Verification

```bash
./.venv/bin/ruff format --check .
./.venv/bin/ruff check .
./.venv/bin/mypy app
./.venv/bin/python -m pytest tests -q
```

The acceptance suite covers all 18 fixtures, exact state/reason expectations, deterministic hashes and order, append-only SQLite behavior, concurrent idempotent replay, policy/tombstone handling, provenance resolution, score formulas, versioned contracts, API routes, human decisions, and zero-I/O receipts.
