# Generated Contract Reference

Contract version: `1.0.0`
Candidate tag: `contracts-v1.0.0-rc1`

All schemas are JSON Schema 2020-12, closed with `additionalProperties: false`,
and require tenant, classification, PII, lawful-purpose, and retention labels.
Nullable fields remain required so omission is distinct from an explicit null decision.

| Model | Specific required fields |
|---|---|
| Tenant | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `region`, `retention_policy_id`, `encryption_key_ref`, `status` |
| Actor | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `actor_type`, `principal`, `role`, `authentication_assurance` |
| ConnectorInstallation | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `provider`, `environment`, `scopes`, `secret_ref`, `connector_schema_version`, `health`, `rate_limits` |
| CapabilityGrant | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `actor_id`, `connector_installation_id`, `object_type`, `operation`, `fields`, `constraints`, `economic_cap`, `currency`, `expires_at`, `approver_actor_id`, `grant_hash`, `status` |
| SourceRecord | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `provider`, `external_id`, `external_version`, `event_time`, `observed_at`, `payload_hash`, `object_uri`, `tombstone` |
| Observation | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `subject`, `predicate`, `value`, `source_record_id`, `event_time`, `effective_time`, `observed_at`, `confidence`, `status`, `supersedes_observation_id` |
| EntityLink | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `left_id`, `right_id`, `method`, `evidence_refs`, `confidence`, `status`, `reviewer_actor_id` |
| ConsentState | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `subject_id`, `purpose`, `channel`, `jurisdiction`, `source_record_id`, `effective_from`, `effective_until`, `status`, `suppression_reasons` |
| EconomicDefinition | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `metric`, `currency`, `cost_basis`, `outcome_window_seconds`, `attribution_policy_id`, `owner_actor_id`, `value_review_threshold` |
| Case | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `module_id`, `case_type`, `subject_id`, `evidence_refs`, `exposure_min`, `exposure_max`, `currency`, `status`, `sla_due_at`, `owner_actor_id`, `reason_codes` |
| Recommendation | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `case_id`, `proposed_action`, `rule_model_version`, `rationale`, `uncertainty`, `evidence_refs` |
| Decision | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `target_type`, `target_id`, `target_hash`, `payload_hash`, `policy_hash`, `grant_hash`, `verdict`, `conditions`, `approved_by_actor_id`, `economic_cap`, `approval_expires_at`, `decided_at` |
| ActionIntent | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `case_id`, `connector_installation_id`, `operation`, `target`, `target_hash`, `payload`, `payload_hash`, `policy_hash`, `grant_hash`, `approved_by_actor_id`, `approval_expires_at`, `economic_cap`, `currency`, `idempotency_key`, `action_fingerprint`, `rollback_plan`, `state` |
| ActionAttempt | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `action_intent_id`, `attempt_number`, `provider_request_id`, `started_at`, `ended_at`, `response_code`, `status`, `error_class`, `ambiguous_commit` |
| Receipt | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `action_intent_id`, `action_attempt_id`, `pre_state`, `pre_state_hash`, `action_fingerprint`, `post_state`, `post_state_hash`, `provider`, `provider_request_id`, `provider_object_id`, `provider_object_version`, `verifier_actor_id`, `verification_method`, `verified_at`, `status`, `rollback_receipt_id`, `receipt_fingerprint` |
| OutcomeWindow | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `action_intent_id`, `cohort_id`, `start_at`, `end_at`, `target_metric`, `holdout_cohort_id`, `confounders`, `eligibility_rule`, `frozen_at`, `window_hash`, `status` |
| Outcome | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `outcome_window_id`, `metric`, `value`, `source_record_id`, `event_time`, `cohort_id`, `quality_flags`, `status`, `outcome_fingerprint` |
| AttributionClaim | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `outcome_ids`, `method`, `estimate_min`, `estimate_max`, `confidence_interval_min`, `confidence_interval_max`, `assumptions`, `evidence_refs`, `status`, `claim_fingerprint` |
| ValueEntry | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `economic_definition_id`, `outcome_id`, `attribution_claim_id`, `receipt_ids`, `value_type`, `amount_min`, `amount_max`, `currency`, `confidence`, `policy_hash`, `approved_by_actor_id`, `non_duplication_key`, `reverses_value_entry_id`, `status` |
| Experiment | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `hypothesis`, `unit_type`, `assignment_rule`, `exposure_definition`, `guardrails`, `stopping_rule`, `economic_definition_id`, `start_at`, `end_at`, `status` |
| EventEnvelope | `specversion`, `id`, `source`, `type`, `subject`, `time`, `observedtime`, `tenantid`, `correlationid`, `causationid`, `dataschema`, `schemaversion`, `classification`, `pii`, `lawfulpurpose`, `retention`, `data` |
| ModuleManifest | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `module_id`, `module_version`, `supported_case_types`, `supported_action_types`, `consumes`, `produces`, `fixture_action_cap` |
| ConnectorCapabilityManifest | `id`, `tenant_id`, `schema_version`, `created_at`, `created_by`, `updated_at`, `trace_id`, `concurrency_version`, `classification`, `pii`, `lawful_purpose`, `retention`, `connector_id`, `provider`, `manifest_version`, `environment`, `capabilities`, `declared_scopes`, `supports_tombstones`, `supports_idempotency_key` |

## Action transitions

The exact v1 transitions are documented in `ACTION_STATE_MACHINE.md` and enforced by
`roi_contracts.state_machine`. Undeclared jumps fail closed.

## Human boundary

Generated fixture expectations are schema/determinism candidates only. Every business
verdict remains `PENDING_HUMAN_SIGNOFF` until Vedant Swami records an exact decision
bound to the fixture-manifest hash.
