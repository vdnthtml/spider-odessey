# Integration contract v0 proposal

This is a proposal to freeze before code integration. Do not let each branch invent competing meanings.

## Canonical envelopes

```json
{
  "schema_version": "spider.v1",
  "event_id": "evt_<stable-id>",
  "event_type": "demand_bet.accepted",
  "occurred_at": "observed platform/system time or null",
  "recorded_at": "control-plane receipt time",
  "tenant_id": "tenant_<id>",
  "persona_id": "persona_<id>",
  "account_id": "account_<id-or-null>",
  "object_id": "dbet_<id>",
  "object_digest": "sha256:<hex>",
  "evidence_ids": ["ev_<id>"],
  "approval_ids": ["appr_<id>"],
  "producer": "demand-intelligence",
  "correlation_id": "loop_<id>"
}
```

## Core objects

### `DemandBet`

Must contain the trend, repeated pain, workaround evidence, buyer/user, reachable wedge, confidence dimensions, source rights, and first test. It is not permission to contact anyone.

### `TargetSet`

Must contain target provenance, inclusion rule, exclusion/suppression result, legal/consent basis where required, freshness, account ownership, and an immutable digest of the exact set.

### `MessageExperiment`

Must contain hypothesis, exactly defined variable, source/proof binding, message variants, expected reader job, channel, measurement windows, and claim boundaries.

### `Approval`

Must bind actor, authority, scope, exact object digest, channel/account, target set, copy/media, rate/budget, expiry, and revocation state. Any mutation invalidates approval.

### `ActionReceipt`

For DMs: idempotency key, campaign, target, account, exact message digest, provider/channel ID, requested/sent/failed timestamps, status, and error classification. Never log credentials or full sensitive payloads unnecessarily.

### `Observation`

Observed delivery/reply/analytics facts with source tier, window, checkpoint, field-level errors, and `null` for unknown. Separate human-classified reply meaning from raw reply text.

### `OutcomeReview`

Human judgment about relevance, trust, ICP fit, conversation quality, qualified action, harms/complaints, and unknowns.

### `Decision`

Required fields:

```json
{
  "because": "evidence-bound explanation",
  "keep": [],
  "stop": [],
  "test_next": "one changed variable",
  "confidence": "low|medium|high",
  "evidence_ids": []
}
```

## Delivery safety invariants

1. `(channel, account, target, message_digest, campaign)` is idempotent.
2. Suppression and opt-out checks run at queue time and immediately before send.
3. Approval binds the exact target-set and message digests.
4. Approval expiry/revocation blocks execution.
5. Rate and spend caps are deterministic, not prompt instructions.
6. A kill switch stops queue acquisition and provider sends.
7. Retries distinguish unknown provider state from safe-to-retry failure.
8. Raw credentials and session material never enter events, logs, prompts, or Git.
9. Persona and tenant boundaries are enforced at storage and service layers.
10. Human review is required before the first live campaign and every material scope expansion.
