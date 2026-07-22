# Master fork prompt

You are integrating a co-founder's DMing system with the bounded engines in this repository. Do not stop at architecture prose: inspect the actual code, write tests, implement the smallest working integration, run it, and report real output.

Read `a.md`, `docs/HANDOFF.md`, `docs/SYSTEM_MAP.md`, `docs/INTEGRATION_CONTRACT.md`, `docs/DATA_AND_PRIVACY.md`, and every `AGENTS.md` in the subtree you touch.

Goal: close one DemandBet → TargetSet → MessageExperiment → digest-bound Approval → idempotent SendReceipt → ReplyObservation → OutcomeReview → Decision loop.

Constraints:
- keep DM, LinkedIn, X, and persona state isolated;
- no auto-publishing/engagement;
- no cookies, session scraping, private endpoints, or unapproved outbound;
- suppression/opt-out overrides all model decisions;
- exact copy, target set, account, rate, and campaign must be approved;
- retries cannot double-send;
- unknown analytics remain null;
- fixture results cannot be called production readiness;
- never add secrets to files or Git.

Deliver:
1. existing DM-system inventory and schema map;
2. versioned shared contracts with migration tests;
3. a read-only Demand Bet import;
4. shadow/dry-run DM adapter and receipts;
5. deterministic idempotency, suppression, rate-limit, expiry, revocation, and kill-switch tests;
6. one exercised end-to-end fixture;
7. an operator runbook and rollback path;
8. a working/gated/missing/intentionally-absent status report.
