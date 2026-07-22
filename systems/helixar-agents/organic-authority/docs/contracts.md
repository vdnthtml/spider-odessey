# Contracts

Canonical versions:

- Envelope and field contract: `organic-authority.v1-draft`
- Opportunity score: `organic-authority-score.v1-provisional`
- Threshold policy: `organic-authority-threshold.v1-provisional`
- Reason namespace: `organic-authority.reason.v1`
- Fixture pack: `organic-authority-fixtures.v1`

Every observation is fixture-mode, immutable, evidence-linked, and canonically SHA-256 hashed. Every proposal binds its opportunity, exact target snapshot, before/after payload, diff hash, proposal hash, expected metric, side effects, rollback concept, and `external_execution_available=false`.

Approval validity requires exact proposal, preview, and target hashes. Receipts are idempotent by site, proposal, target, and decision hashes and always report zero network calls and zero external writes.
