# Demand Intelligence MVP — Repository Rules

## Scope
This independent repository implements the fixture-only Helixar Demand Intelligence field MVP: Sherlock movement assessment, Moriarty pain assessment, overlap ranking, immutable human decisions, receipts, metrics, and a functional operator UI.

## Hard boundaries
- `FIXTURE_MODE_ONLY=1` is mandatory. No live connectors, network acquisition, publishing, outreach, spend, CMS/CRM mutation, customer data, migration, Oracle identity, or Fleet integration.
- Do not read or copy `.env`, `TOOLS.md`, provider configuration, credentials, caches, generated artifacts, or source connectors from Ultron.
- Existing Ultron code has unknown reuse licensing. Reimplement packet concepts; do not copy its code.
- Tests and the demo must make zero application network calls outside localhost and zero external writes.
- Never claim predictive accuracy from fixture acceptance.

## Architecture boundaries
- Backend contracts are versioned Pydantic models.
- Connectors only implement the local fixture port.
- Domain scoring is deterministic and performs no I/O.
- SQLite writes are append-only for runs, decisions, receipts, feedback, and metrics.
- API routes orchestrate services; they do not calculate canonical scores inline.
- Frontend renders backend scores and never recomputes them.

## Quality
Use test-first development. Run backend tests/lint/type checks, frontend unit tests/build, and the Playwright main flow before handoff. Keep dependencies, caches, databases, screenshots, and build output in this repository or a safe temporary path, never Dystopia.
