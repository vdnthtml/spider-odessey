# Athena + Narayan — Fixture Content Distribution

A local, evidence-led operator surface for source validation, claim mapping, source-asset review, channel-native previews, exact-hash approvals, append-only receipts, and scoped feedback.

> **Permanent stop:** fixture mode only. No posting, CMS drafts, sends, scheduling, uploads, engagement, credentials, or network adapters exist.

## Safety contract

```env
NO_AUTO_POSTING=true
ALLOW_NETWORK=false
ALLOW_EXTERNAL_WRITES=false
```

Every generated receipt reports zero network requests, external writes, posts, schedules, sends, and cost. Synthetic evidence uses `.invalid` domains. Four fixture personas contain policy/profile references only.

## Stack and setup

Python 3.11, FastAPI/Pydantic/SQLite, React/TypeScript/Vite, pytest, Vitest and Playwright.

```bash
make setup
make test
make check
make demo
```

Backend: http://127.0.0.1:8000/docs
UI: http://127.0.0.1:5173

`make demo` starts both processes in the foreground via the process manager; use `make backend` and `make frontend` in separate terminals if preferred.

## Operator routes

`/`, `/source-packs/fixture`, `/briefs/fixture`, `/drafts/draft_fixture_06`, `/derivatives/fixture`, `/approvals`, `/repurpose`, `/calendar`, `/receipts`, `/performance`, `/settings/personas`.

The API includes local idempotent run/brief/draft/approval/preview mutations, source validation, derivative generation, receipts, manual provenance/performance import, persona status, and a `423` external-action sentinel. It intentionally has no functional publishing route.

## Fixtures

All CD-F01…CD-F20 packet cases are exposed by `GET /api/v1/fixtures` and automatically asserted in backend tests, including stale/conflicting evidence, unsupported claims, thin information gain, persona leakage quarantine, platform/compliance limits, revision invalidation, conservative capability conflicts, idempotency and manual receipt matching.

Runtime SQLite (`data/`), exports, build output and screenshots are ignored.
