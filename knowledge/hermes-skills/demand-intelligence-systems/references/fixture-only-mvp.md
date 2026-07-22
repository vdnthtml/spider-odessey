# Fixture-only Demand Intelligence MVP pattern

Use this reference when an evidence-backed research packet authorizes an isolated Sherlock + Moriarty proof but live connectors, credentials, customer data, or production actions remain gated.

## Proven architecture

```text
Reviewed synthetic fixture adapter
  → terms/provenance gate
  → dedupe + source-family collapse
  → Sherlock movement assessment
  → Moriarty pain/workaround assessment
  → overlap + versioned DemandBet
  → human approve/reject/hold
  → append-only decision and execution receipts
```

Keep movement, pain, evidence confidence, manipulation risk, freshness, and semantic bet strength separate. The frontend displays canonical backend scores; it never recomputes them.

## Minimum implementation surface

- FastAPI/Pydantic or equivalent typed backend.
- Deterministic scoring with no I/O in domain functions.
- SQLite append-only runs, decisions, feedback, metrics, tombstones, and receipts.
- Fixture connector only; startup fails closed unless fixture mode is explicit.
- Operator UI: overview, radar, movement detail, pain explorer, overlap, bet/evidence detail, approvals, run/receipt detail, and source governance.
- Visible fixture-mode banner and loading/empty/partial/stale/denied/error states.
- Idempotency keys for fixture replay and human decisions.

## Acceptance oracle classes

Cover at least these behaviors:

1. strong multi-source movement + repeated pain → candidate;
2. viral single-source spike → watch;
3. pain without movement and movement without pain;
4. syndicated duplicates and employer reposts collapse to one source family;
5. aliases merge while homonyms stay ambiguous;
6. counterevidence, source outages, stale evidence, and unresolved saturation hold or expire safely;
7. manipulation and denied sources quarantine without score contribution;
8. low sample/baseline stays watch;
9. repeated approval with one idempotency key creates one decision/receipt;
10. rejection appends feedback without rewriting old scores;
11. tombstoned evidence loses display text and future score contribution.

## Verification sequence

1. Run backend formatter, lint, type checks, and full tests.
2. Run UI unit tests and production build.
3. Run a browser E2E flow: load fixtures → inspect overlap → open evidence → decide once → verify immutable zero-I/O receipt → replay → confirm unchanged hash/order.
4. Start the app locally and inspect it in a real browser, not only Playwright.
5. Capture a screenshot outside the knowledge vault and record its path and checksum in the run receipt.
6. Scan source/config files for secret and PII classes without printing matched values.
7. Verify generated databases, virtual environments, Node modules, builds, reports, screenshots, and `*.tsbuildinfo` are ignored before committing.
8. Commit the independent repository, confirm clean status, then reconcile the canonical packet, project note, current snapshot, daily log, and run receipt.

## Readiness language

A passing fixture-only MVP proves deterministic mechanics, operator usability, provenance, idempotency, and safety boundaries. It does **not** prove predictive accuracy, lawful live-source availability, calibration, production readiness, or permission to publish, contact, spend, or process customer data.

A live smoke run is required only for a separately authorized live/shadow phase. Do not weaken an explicitly fixture-only boundary merely to satisfy a generic live-smoke checklist.

## Collision recovery

If another builder already owns the implementation root, stop writes. After that owner leaves a completed receipt and source activity has stopped, a second Hermes chat may independently rerun verification. It should preserve the artifact, add only missing acceptance evidence (for example screenshot, generated-file ignores, commit, or Dystopia reconciliation), and state that it re-verified rather than claiming sole authorship.
