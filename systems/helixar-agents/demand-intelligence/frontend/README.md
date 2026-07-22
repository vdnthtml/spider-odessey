# Helixar Demand Intelligence operator UI

A React/Vite operator surface for the fixture-only Demand Intelligence API. The UI displays canonical backend scores, provenance, source policy, run metrics, immutable decision receipts, and explicit partial/stale/blocked states. It never recomputes scores or authorizes production actions.

## Prerequisites

- Node dependencies already installed with the lockfile
- The sibling backend virtual environment at `../backend/.venv`
- `FIXTURE_MODE_ONLY=1` whenever the backend runs

## Run locally

In one terminal:

```bash
cd ../backend
FIXTURE_MODE_ONLY=1 ./.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
```

In this directory:

```bash
npm run dev
```

Open <http://localhost:5173>. The default API base is `http://localhost:8000/api/v1`; override it at build/dev time with `VITE_API_BASE_URL` if required.

## Verification

```bash
npm test -- --run
npm run build
npm run test:e2e
```

The Playwright config starts both localhost services and exercises the main fixture review flow in Chromium. If the pinned browser is not installed, install it once with:

```bash
npx playwright install chromium
```

No test makes an application request outside localhost. Generated `dist`, Playwright reports, and test results are ignored by git.

## Routes

- `/` — control-room overview
- `/radar` — ranked demand bets and filters
- `/topics/:topicId` — Sherlock movement detail
- `/pain` and `/pain/:clusterId` — pain queue and Moriarty detail
- `/overlap` — movement × pain compatibility matrix
- `/bets/:betId` — evidence review and human decision boundary
- `/approvals` — pending review and immutable decision receipts
- `/runs/:runId` — run hashes, replay check, metrics, and receipts
- `/sources` — source manifests, terms, reliability, and bias
