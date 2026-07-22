# DM integration prompt

Inspect the existing DM system directly. Map campaigns, targets, message variants, accounts, queues, sends, retries, replies, opt-outs, provider IDs, analytics, credentials, and operator controls to `docs/INTEGRATION_CONTRACT.md`.

Implement shadow mode first. A shadow run must create the exact would-send TargetSet, message digest, approval requirement, rate plan, and receipts while making zero provider sends. Then implement a separately gated live adapter only if explicit authority exists.

Hard tests: duplicate retry, provider timeout with unknown state, opt-out arriving after queueing, approval revoked before send, mutated message after approval, target-set drift, rate-cap exhaustion, kill switch, cross-tenant access, and partial batch failure. Never infer consent or reply intent.
