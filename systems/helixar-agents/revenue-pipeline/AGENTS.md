# Repository Operating Rules

This repository is the independent Revenue and Pipeline Phase 0 field.

1. Preserve `ANALYSIS_ONLY_NO_OUTBOUND`; do not add external connectors, credentials, CRM/customer data, outbound, billing, or production mutation.
2. Use repository-owned synthetic pseudonymous fixtures only.
3. Every persisted object and API operation is tenant-scoped.
4. Every computation, decision, block, reset, deletion, and replay produces an append-only receipt with `external_effect=false`.
5. Keep pipeline, booked value, invoices, gross cash, net cash, recognized revenue, capacity, and costs distinct.
6. Janus output is observational and must show model alternatives, ranges, confidence, and the no-causality warning.
7. Use strict TDD for behavior changes. Run backend, frontend, and browser suites before committing.
8. Stop after fixture-only Phase 0. Any live data or connector phase requires explicit approval and a new security/privacy review.
