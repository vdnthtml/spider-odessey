# Shared contracts prompt

Own only `contracts/v1` (create it if absent) and contract tests. Inspect all engines before defining types. Produce one canonical envelope and typed objects for Evidence, DemandBet, TargetSet, MessageExperiment, Approval, ActionReceipt, Observation, OutcomeReview, and Decision.

Requirements: stable IDs, schema versions, object digests, tenant/persona/account isolation, observed-vs-recorded timestamps, null preservation, append-only corrections, exact scope-bound approvals, and resolvable evidence IDs. Add compatibility adapters rather than rewriting every engine. Prove cross-language fixtures serialize identically. Do not implement channel execution.
