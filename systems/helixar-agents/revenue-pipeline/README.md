# Revenue Pipeline Phase 0

Fixture-only Kuber + Janus + Dhan revenue/pipeline intelligence field with a local FastAPI/SQLite backend and React operator UI.

## Hard boundary

- `ANALYSIS_ONLY_NO_OUTBOUND=true`
- synthetic pseudonymous fixtures only
- no CRM/provider credentials or customer/contact data
- no connector, send, dial, book, sync, enrich, billing, or external-write route
- all execution receipts force `external_effect=false`
- local loopback UI/API only

## Architecture

- `backend/app/contracts.py` — strict typed pseudonymous contracts
- `backend/app/kuber.py` — deterministic freshness, aggregation, consent gates, explainable priority
- `backend/app/janus.py` — eligible-touch filtering and four-model attribution
- `backend/app/dhan.py` — separated value rungs, full cost stack, ROI ranges and five stress cases
- `backend/app/storage.py` — tenant-scoped SQLite decisions, immutable runs, append-only receipts
- `backend/fixtures/revenue_pipeline/golden/` — 29 deterministic golden fixture receipts
- `frontend/src/App.tsx` — nine-route operator console
- `frontend/e2e/main-flow.spec.ts` — desktop/mobile browser flow and screenshots

## Run

```bash
cd backend
uv sync --extra dev
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000

cd ../frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`.

## Verify

```bash
cd backend
uv run pytest -q
uv run ruff check .
uv run ruff format --check .
uv run mypy app tests

cd ../frontend
npm test
npm run build
npm run e2e
```

## Scope limit

This is a synthetic Phase 0 mechanics/UI proof, not production acceptance. Real connectors, identity mapping, legal/consent mapping, retention, accounting policy, FX, security ownership, and production deployment remain separately gated.
