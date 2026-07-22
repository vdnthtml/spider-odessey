# Organic Authority repository rules

## Scope

This repository contains the clean-room, fixture-only Organic Authority OA1 MVP defined by the Dystopia Organic Authority research packet.

## Mandatory boundaries

- Runtime requires `FIXTURE_MODE_ONLY=1` and must fail closed otherwise.
- Never read, copy, import, execute, or summarize excluded Ultron connector/source/history files.
- Do not add live GSC, Bing, WordPress, Yoast, PageSpeed, Serper, crawl, CMS, publishing, IndexNow, schedule, secret, customer-data, Oracle-identity, migration, or Fleet integration paths.
- Fixtures are synthetic and use `example.com` or `.invalid` domains only.
- Every displayed recommendation resolves to evidence and provenance.
- All proposals are previews; every receipt reports zero network calls and zero external writes.
- Canonical scores, hashes, reason codes, and decisions are computed by the backend, never in the UI.
- Use test-first RED → GREEN → REFACTOR for behavior changes.
- Keep venvs, node_modules, databases, caches, builds, screenshots, and test artifacts outside tracked source.

## Verification

Before handoff, run backend formatting, lint, types and tests; frontend unit tests and build; Playwright main flow; fixture replay/hash/order checks; secret/PII scan; and `git diff --check`.
