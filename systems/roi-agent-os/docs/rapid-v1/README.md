# Revenue Leak Recovery local demo

From the RAPID-01 worktree:

```bash
make demo-reset
make demo-test
make demo
```

`make demo` builds the production UI, resets and runs the deterministic SQLite fixture, prints `http://127.0.0.1:8765`, and serves the UI and API from one Uvicorn process. Stop it with **Ctrl-C once**; the foreground process exits without a retained child.

The demo always starts in `FIXTURE` mode. A non-fixture `RAPID_MODE` fails closed with `FIXTURE_MODE_REQUIRED`. The three files in `fixtures/demo/` are the runtime oracle source for connector state, evidence, cases, and proposals.

Approval identity is server-controlled as `fixture-operator`; clients submit only the tenant and current proposal hash. Exact duplicate approvals serialize and return the existing active grant without advancing fixture time or replacing issuance. Mutation payloads are strict and the kill switch accepts only literal JSON booleans. Every mutation requires exactly one unambiguous `application/json` or grammatically valid `application/*+json` header, with no parameter or one canonical UTF-8 charset; duplicate Content-Type/Content-Length and hostile length values fail closed. Bodies are read incrementally and stop at 64 KiB, with 32 nesting levels and 128-character numeric literals. UTF-16/32, malformed UTF-8, invalid Unicode scalars, duplicate keys, non-finite/overflowing numbers, oversized integers, deep nesting, and malformed syntax return stable client errors across normalized JSON media types. Fixture inputs use strict per-case schemas and fail closed if extra JSON files, CRM creation, outward contact, empty identifiers, or the internal-action allowlist changes. The proposal hash binds tenant, operation, target, every before/after value, reason, reversibility, TTL, and idempotency key. The approval screen renders every hash-bound before/after field. Ambiguous simulator outcomes are completed through `POST /api/cases/{case_id}/reconcile` without issuing another effect; reconciliation revalidates proposal integrity, active approval, expiry, kill switch, simulator observation, and receipt/effect linkage. Internal escalations serialize concurrent duplicates and validate persisted internal-only evidence. Verified receipts bind full fixture provenance and exact deterministic verification time; post-state equality to the approved change is recomputed instead of trusting a connector boolean. Outcome creation and replay bind the relational tenant/case, exact named fixture semantics, and deterministic receipt-relative observation time.

SQLite schema version 4 uses composite tenant foreign keys and unique tenant/link constraints for proposals, approvals, receipts, and outcomes. Approval issuance is fixed to the immutable fixture reset clock, with expiry derived from that time plus the hash-bound TTL. Persisted public projections are checked against relational tenant, ID, and linkage columns before use. The fixture-only migration discards disposable pre-v4 local state; `make demo-reset` then recreates the deterministic oracle. All five provider cards are backed by in-process simulator objects implementing `health`, `read`, `plan`, `execute`, and `verify`; network remains disabled.

See [[runbooks/fixture-boundary|fixture boundary]] and [[runbooks/demo-reset|demo reset]].
