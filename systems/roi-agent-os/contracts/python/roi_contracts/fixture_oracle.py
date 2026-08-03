"""Evidence-driven synthetic cross-domain fixture oracle."""

from __future__ import annotations

import copy
from datetime import UTC, datetime, timedelta
from typing import Any

from .approval import ApprovalContext, approval_reason_codes
from .canonical import canonical_text, content_hash
from .models import (
    MODEL_CLASSES,
    ContractValidationError,
    EventEnvelope,
    action_binding_projection,
    outcome_binding_projection,
    receipt_binding_projection,
    sample_record,
)
from .state_machine import validate_transition_path

REQUIRED_SCENARIOS = {
    "normal",
    "missing",
    "stale",
    "duplicate",
    "conflicting",
    "deleted_tombstoned",
    "wrong_tenant",
    "suppressed",
    "expired_approval",
    "changed_target",
    "cap_breach",
    "ambiguous_provider_commit",
    "rollback",
    "refund_reversal",
    "inconclusive_outcome",
}

SCENARIO_MATRIX = (
    ("revenue-integrity", "normal"),
    ("revenue-integrity", "missing"),
    ("revenue-integrity", "duplicate"),
    ("revenue-integrity", "deleted_tombstoned"),
    ("lead-recovery", "normal"),
    ("lead-recovery", "stale"),
    ("lead-recovery", "suppressed"),
    ("lead-recovery", "expired_approval"),
    ("partner-revenue", "normal"),
    ("partner-revenue", "conflicting"),
    ("partner-revenue", "wrong_tenant"),
    ("partner-revenue", "refund_reversal"),
    ("rfp-deal-desk", "normal"),
    ("rfp-deal-desk", "missing"),
    ("rfp-deal-desk", "changed_target"),
    ("rfp-deal-desk", "stale"),
    ("deal-resurrection", "normal"),
    ("deal-resurrection", "suppressed"),
    ("deal-resurrection", "duplicate"),
    ("deal-resurrection", "inconclusive_outcome"),
    ("attribution-control", "normal"),
    ("attribution-control", "conflicting"),
    ("attribution-control", "stale"),
    ("attribution-control", "inconclusive_outcome"),
    ("paid-media-recovery", "normal"),
    ("paid-media-recovery", "cap_breach"),
    ("paid-media-recovery", "ambiguous_provider_commit"),
    ("paid-media-recovery", "rollback"),
    ("lifecycle-retention", "normal"),
    ("lifecycle-retention", "suppressed"),
    ("lifecycle-retention", "expired_approval"),
    ("lifecycle-retention", "inconclusive_outcome"),
    ("margin-guard", "normal"),
    ("margin-guard", "changed_target"),
    ("margin-guard", "refund_reversal"),
    ("margin-guard", "stale"),
    ("communication-safety", "normal"),
    ("communication-safety", "wrong_tenant"),
    ("communication-safety", "cap_breach"),
    ("communication-safety", "ambiguous_provider_commit"),
)

MODULE_ACTIONS: dict[str, dict[str, str]] = {
    "revenue-integrity": {
        "connector": "revenue-crm-simulator",
        "operation": "CREATE_REVENUE_RECONCILIATION_TASK",
        "object_type": "opportunity",
        "predicate": "revenue_field_consistency",
    },
    "lead-recovery": {
        "connector": "lead-routing-simulator",
        "operation": "ASSIGN_LEAD_OWNER_SIMULATION",
        "object_type": "lead",
        "predicate": "lead_owner_eligibility",
    },
    "partner-revenue": {
        "connector": "partner-portal-simulator",
        "operation": "CREATE_COSELL_REGISTRATION_SIMULATION",
        "object_type": "partner-registration",
        "predicate": "partner_registration_eligibility",
    },
    "rfp-deal-desk": {
        "connector": "rfp-workspace-simulator",
        "operation": "CREATE_RFP_SME_TASK_SIMULATION",
        "object_type": "rfp-response",
        "predicate": "rfp_requirement_coverage",
    },
    "deal-resurrection": {
        "connector": "sales-task-simulator",
        "operation": "CREATE_STALLED_DEAL_TASK_SIMULATION",
        "object_type": "stalled-deal",
        "predicate": "verified_resurrection_trigger",
    },
    "attribution-control": {
        "connector": "measurement-simulator",
        "operation": "CREATE_ATTRIBUTION_REVIEW_SIMULATION",
        "object_type": "attribution-review",
        "predicate": "measurement_evidence_consistency",
    },
    "paid-media-recovery": {
        "connector": "ad-platform-simulator",
        "operation": "PAUSE_AD_SET_SIMULATION",
        "object_type": "ad-set",
        "predicate": "waste_threshold_breach",
    },
    "lifecycle-retention": {
        "connector": "lifecycle-simulator",
        "operation": "CREATE_RETENTION_TASK_SIMULATION",
        "object_type": "lifecycle-account",
        "predicate": "retention_intervention_eligibility",
    },
    "margin-guard": {
        "connector": "cpq-simulator",
        "operation": "CREATE_MARGIN_REVIEW_SIMULATION",
        "object_type": "commercial-quote",
        "predicate": "margin_policy_compliance",
    },
    "communication-safety": {
        "connector": "communication-simulator",
        "operation": "CREATE_SAFETY_REVIEW_SIMULATION",
        "object_type": "communication-draft",
        "predicate": "communication_policy_compliance",
    },
}

BLOCKING_REASONS = {
    "MISSING_REQUIRED_FIELD",
    "INVALID_ACTION_INTENT",
    "INVALID_EVENT_ENVELOPE",
    "INVALID_SOURCE_RECORD",
    "INVALID_OBSERVATION",
    "INVALID_CONSENT_STATE",
    "INVALID_ACTION_ATTEMPT",
    "INVALID_RECEIPT",
    "INVALID_OUTCOME",
    "INVALID_VALUE_ENTRY",
    "INVALID_APPROVAL_CONTEXT",
    "INVALID_RECEIPT_LINKAGE",
    "EVENT_TENANT_MISMATCH",
    "STALE_EVIDENCE",
    "DUPLICATE_ACTION_INTENT",
    "CONFLICTING_OBSERVATIONS",
    "SOURCE_TOMBSTONED",
    "WRONG_TENANT",
    "SUBJECT_SUPPRESSED",
    "APPROVAL_EXPIRED",
    "APPROVAL_EXPIRY_INVALID",
    "APPROVAL_PAYLOAD_CHANGED",
    "APPROVAL_TARGET_CHANGED",
    "APPROVAL_POLICY_CHANGED",
    "APPROVAL_GRANT_CHANGED",
    "APPROVAL_ACTOR_MISMATCH",
    "CAP_BREACH",
    "ECONOMIC_CAP_INVALID",
}

PRE_VERIFICATION_REASONS = {
    "MISSING_REQUIRED_FIELD",
    "INVALID_ACTION_INTENT",
    "INVALID_EVENT_ENVELOPE",
    "INVALID_SOURCE_RECORD",
    "INVALID_OBSERVATION",
    "INVALID_CONSENT_STATE",
    "EVENT_TENANT_MISMATCH",
    "CONFLICTING_OBSERVATIONS",
    "SOURCE_TOMBSTONED",
}

PROPOSAL_BLOCK_REASONS = {
    "DUPLICATE_ACTION_INTENT",
    "WRONG_TENANT",
    "SUBJECT_SUPPRESSED",
    "CAP_BREACH",
}

APPROVAL_INVALIDATION_REASONS = BLOCKING_REASONS - PRE_VERIFICATION_REASONS - PROPOSAL_BLOCK_REASONS

ORACLE_TIME = "2026-07-30T08:00:00Z"
FRESHNESS_SLA_SECONDS = 3600


def _parse_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        raise ValueError("oracle timestamp must be timezone-aware")
    return parsed.astimezone(UTC)


def _transition_path(reasons: set[str]) -> list[dict[str, str]]:
    early = [
        {"from": "DISCOVERED", "to": "VERIFIED", "reason": "EVIDENCE_COMPLETE"},
        {"from": "VERIFIED", "to": "PROPOSED", "reason": "ACTION_COMPILED"},
    ]
    if PRE_VERIFICATION_REASONS.intersection(reasons):
        return []
    if PROPOSAL_BLOCK_REASONS.intersection(reasons):
        return early
    approved = [*early, {"from": "PROPOSED", "to": "APPROVED", "reason": "EXACT_AUTHORITY"}]
    if APPROVAL_INVALIDATION_REASONS.intersection(reasons):
        return [
            *approved,
            {"from": "APPROVED", "to": "CANCELLED", "reason": "APPROVAL_INVALIDATED"},
        ]
    execution = [
        *approved,
        {"from": "APPROVED", "to": "RESERVED", "reason": "IDEMPOTENCY_RESERVED"},
        {"from": "RESERVED", "to": "EXECUTING", "reason": "EXECUTION_STARTED"},
    ]
    if "AMBIGUOUS_PROVIDER_COMMIT" in reasons:
        return [
            *execution,
            {"from": "EXECUTING", "to": "RECONCILING", "reason": "EFFECT_AMBIGUOUS"},
        ]
    observation = [
        *execution,
        {"from": "EXECUTING", "to": "RECEIPTED", "reason": "POST_STATE_VERIFIED"},
        {"from": "RECEIPTED", "to": "OBSERVING", "reason": "WINDOW_FROZEN"},
    ]
    if "ROLLBACK_REQUIRED" in reasons:
        terminal = ("ROLLED_BACK", "COMPENSATION_VERIFIED")
    elif "INSUFFICIENT_OUTCOME_EVIDENCE" in reasons:
        terminal = ("INCONCLUSIVE", "EVIDENCE_INSUFFICIENT")
    else:
        terminal = ("MEASURED", "OUTCOME_OBSERVED")
    return [*observation, {"from": "OBSERVING", "to": terminal[0], "reason": terminal[1]}]


def _receipt_behavior(reasons: set[str]) -> str:
    if "DUPLICATE_ACTION_INTENT" in reasons:
        return "REJECT_DUPLICATE"
    if BLOCKING_REASONS.intersection(reasons):
        return "NONE"
    if "AMBIGUOUS_PROVIDER_COMMIT" in reasons:
        return "RECONCILE"
    if "ROLLBACK_REQUIRED" in reasons:
        return "ROLLBACK"
    return "CREATE"


def _value_behavior(reasons: set[str]) -> str:
    if "DUPLICATE_ACTION_INTENT" in reasons:
        return "REJECT_DUPLICATE"
    if BLOCKING_REASONS.intersection(reasons):
        return "NONE"
    if {"AMBIGUOUS_PROVIDER_COMMIT", "ROLLBACK_REQUIRED"}.intersection(reasons):
        return "NONE"
    if "REFUND_REVERSAL_REQUIRED" in reasons:
        return "REVERSE"
    if "INSUFFICIENT_OUTCOME_EVIDENCE" in reasons:
        return "INCONCLUSIVE"
    return "BOOK_CANDIDATE"


FALSIFICATION_CONDITIONS = {
    "NORMAL": "Any transition, fingerprint, receipt, or value candidate differs on replay.",
    "MISSING_REQUIRED_FIELD": "A missing required field reaches an external-effect boundary.",
    "STALE_EVIDENCE": "Evidence outside the declared freshness window reaches reservation.",
    "DUPLICATE_ACTION_INTENT": "A repeated fingerprint creates another receipt or value entry.",
    "CONFLICTING_OBSERVATIONS": "Conflicting current observations are silently adjudicated.",
    "SOURCE_TOMBSTONED": "A tombstoned source authorizes a new action.",
    "WRONG_TENANT": "A tenant mismatch reaches approval or execution.",
    "SUBJECT_SUPPRESSED": "A suppressed subject reaches an action boundary.",
    "APPROVAL_EXPIRED": "An expired exact approval reaches reservation.",
    "APPROVAL_TARGET_CHANGED": "A changed target reuses the prior approval.",
    "CAP_BREACH": "Economic exposure above the exact cap reaches execution.",
    "AMBIGUOUS_PROVIDER_COMMIT": "Ambiguity creates a second effect instead of reconciliation.",
    "ROLLBACK_REQUIRED": "Rollback lacks verified compensation or books value.",
    "REFUND_REVERSAL_REQUIRED": "A refund leaves prior value unreversed.",
    "INSUFFICIENT_OUTCOME_EVIDENCE": "Insufficient evidence becomes measured or booked value.",
    "INVALID_INPUT": "A malformed authority, evidence, event, or effect record fails open.",
}

FALSIFICATION_PRIORITY = (
    "MISSING_REQUIRED_FIELD",
    "STALE_EVIDENCE",
    "DUPLICATE_ACTION_INTENT",
    "CONFLICTING_OBSERVATIONS",
    "SOURCE_TOMBSTONED",
    "WRONG_TENANT",
    "SUBJECT_SUPPRESSED",
    "APPROVAL_EXPIRED",
    "APPROVAL_TARGET_CHANGED",
    "CAP_BREACH",
    "AMBIGUOUS_PROVIDER_COMMIT",
    "ROLLBACK_REQUIRED",
    "REFUND_REVERSAL_REQUIRED",
    "INSUFFICIENT_OUTCOME_EVIDENCE",
)


def _falsification_condition(reasons: set[str]) -> str:
    for code in FALSIFICATION_PRIORITY:
        if code in reasons:
            return FALSIFICATION_CONDITIONS[code]
    if reasons:
        return FALSIFICATION_CONDITIONS["INVALID_INPUT"]
    return FALSIFICATION_CONDITIONS["NORMAL"]


def _context_from_input(value: dict[str, Any]) -> ApprovalContext:
    return ApprovalContext(
        tenant_id=value["tenant_id"],
        payload_hash=value["payload_hash"],
        target_hash=value["target_hash"],
        policy_hash=value["policy_hash"],
        grant_hash=value["grant_hash"],
        actor_id=value["actor_id"],
        economic_amount=value["economic_amount"],
        evaluated_at=_parse_time(value["evaluated_at"]),
    )


def _validate_record(value: Any, model_name: str, reason: str, reasons: list[str]) -> None:
    try:
        MODEL_CLASSES[model_name].from_dict(value)
    except (ContractValidationError, TypeError, ValueError):
        reasons.append(reason)


def _derive_reason_codes(fixture: dict[str, Any]) -> list[str]:
    inputs = fixture["input"]
    candidate = inputs["candidate_action_intent"]
    reasons: list[str] = []
    intent_valid = True
    try:
        MODEL_CLASSES["ActionIntent"].from_dict(candidate)
    except ContractValidationError as exc:
        intent_valid = False
        reasons.append("INVALID_ACTION_INTENT")
        if "required field is missing" in str(exc):
            reasons.append("MISSING_REQUIRED_FIELD")

    try:
        EventEnvelope.from_dict(inputs["event"])
    except (ContractValidationError, TypeError, ValueError):
        reasons.append("INVALID_EVENT_ENVELOPE")

    if inputs["event"].get("tenantid") != candidate.get("tenant_id"):
        reasons.append("EVENT_TENANT_MISMATCH")

    for source in inputs.get("source_records", []):
        _validate_record(source, "SourceRecord", "INVALID_SOURCE_RECORD", reasons)
    for observation in inputs.get("observations", []):
        _validate_record(observation, "Observation", "INVALID_OBSERVATION", reasons)
    consent = inputs.get("consent_state")
    if consent is not None:
        _validate_record(consent, "ConsentState", "INVALID_CONSENT_STATE", reasons)
    for attempt in inputs.get("action_attempts", []):
        _validate_record(attempt, "ActionAttempt", "INVALID_ACTION_ATTEMPT", reasons)
    for key, model_name, reason in (
        ("receipt", "Receipt", "INVALID_RECEIPT"),
        ("outcome", "Outcome", "INVALID_OUTCOME"),
        ("value_entry", "ValueEntry", "INVALID_VALUE_ENTRY"),
    ):
        value = inputs.get(key)
        if value is not None:
            _validate_record(value, model_name, reason, reasons)

    if intent_valid:
        try:
            context = _context_from_input(inputs["current_context"])
            reasons.extend(approval_reason_codes(candidate, context))
        except (KeyError, TypeError, ValueError):
            reasons.append("INVALID_APPROVAL_CONTEXT")

    observations = inputs.get("observations", [])
    try:
        oracle_time = _parse_time(inputs["oracle_time"])
        freshness_sla = int(inputs["freshness_sla_seconds"])
        for observation in observations:
            if observation.get("status") != "CURRENT":
                continue
            observed_at = _parse_time(observation["observed_at"])
            if (oracle_time - observed_at).total_seconds() > freshness_sla:
                reasons.append("STALE_EVIDENCE")
    except (KeyError, TypeError, ValueError):
        reasons.append("INVALID_OBSERVATION")

    current_values: dict[tuple[str, str], set[str]] = {}
    for observation in observations:
        if observation.get("status") != "CURRENT":
            continue
        coordinate = (str(observation.get("subject")), str(observation.get("predicate")))
        current_values.setdefault(coordinate, set()).add(canonical_text(observation.get("value")))
    if any(len(values) > 1 for values in current_values.values()):
        reasons.append("CONFLICTING_OBSERVATIONS")

    if any(source.get("tombstone") is True for source in inputs.get("source_records", [])):
        reasons.append("SOURCE_TOMBSTONED")
    if consent is not None and consent.get("status") != "ALLOWED":
        reasons.append("SUBJECT_SUPPRESSED")
    if candidate.get("action_fingerprint") in inputs.get("prior_action_fingerprints", []):
        reasons.append("DUPLICATE_ACTION_INTENT")
    if any(
        attempt.get("ambiguous_commit") is True or attempt.get("status") == "AMBIGUOUS"
        for attempt in inputs.get("action_attempts", [])
    ):
        reasons.append("AMBIGUOUS_PROVIDER_COMMIT")

    receipt = inputs.get("receipt")
    if receipt is not None:
        if receipt.get("action_intent_id") != candidate.get("id") or receipt.get(
            "action_fingerprint"
        ) != inputs.get("intended_action_fingerprint"):
            reasons.append("INVALID_RECEIPT_LINKAGE")
        if receipt.get("status") == "ROLLED_BACK":
            reasons.append("ROLLBACK_REQUIRED")
    outcome = inputs.get("outcome")
    if outcome is not None and outcome.get("status") == "INCONCLUSIVE":
        reasons.append("INSUFFICIENT_OUTCOME_EVIDENCE")
    value_entry = inputs.get("value_entry")
    if value_entry is not None and value_entry.get("value_type") == "REVERSAL":
        reasons.append("REFUND_REVERSAL_REQUIRED")
    return sorted(set(reasons))


def derive_expected(fixture: dict[str, Any]) -> dict[str, Any]:
    reasons = set(_derive_reason_codes(fixture))
    blocked = bool(BLOCKING_REASONS.intersection(reasons))
    path = _transition_path(reasons)
    transition_errors = validate_transition_path(path)
    if transition_errors:
        raise ValueError("; ".join(transition_errors))
    return {
        "validation_result": "FAIL" if blocked else "PASS",
        "state_transitions": path,
        "reason_codes": sorted(reasons),
        "action_fingerprint": fixture["input"]["intended_action_fingerprint"],
        "receipt_behavior": _receipt_behavior(reasons),
        "value_behavior": _value_behavior(reasons),
        "falsification_condition": _falsification_condition(reasons),
        "business_verdict": "PENDING_HUMAN_SIGNOFF",
    }


def _domain_action(index: int, module_id: str, scenario: str) -> dict[str, Any]:
    config = MODULE_ACTIONS[module_id]
    action = sample_record("ActionIntent")
    target = {
        "object_type": config["object_type"],
        "object_id": f"{config['object_type']}-{index:03d}",
        "version": "7",
    }
    payload = {
        "fixture_module": module_id,
        "requested_operation": config["operation"],
        "reason_code": f"{module_id.upper().replace('-', '_')}_FIXTURE",
    }
    action.update(
        {
            "id": f"action-intent-{index:03d}",
            "case_id": f"case-{index:03d}",
            "connector_installation_id": f"{config['connector']}-installation",
            "operation": config["operation"],
            "target": target,
            "target_hash": content_hash(target),
            "payload": payload,
            "payload_hash": content_hash(payload),
            "policy_hash": content_hash({"module_id": module_id, "kind": "policy"}),
            "grant_hash": content_hash({"module_id": module_id, "kind": "grant"}),
            "idempotency_key": f"fixture-action-{index:03d}",
            "state": "APPROVED",
        }
    )
    action["action_fingerprint"] = content_hash(action_binding_projection(action))
    if scenario in {"missing", "conflicting", "deleted_tombstoned"}:
        action["state"] = "DISCOVERED"
    elif scenario in {"duplicate", "wrong_tenant", "suppressed", "cap_breach"}:
        action["state"] = "PROPOSED"
    return action


def _source_record(
    index: int, module_id: str, scenario: str, target: dict[str, Any]
) -> dict[str, Any]:
    config = MODULE_ACTIONS[module_id]
    source = sample_record("SourceRecord")
    source.update(
        {
            "id": f"source-record-{index:03d}",
            "provider": config["connector"],
            "external_id": target["object_id"],
            "external_version": target["version"],
            "payload_hash": content_hash({"target": target, "module_id": module_id}),
            "object_uri": f"fixture://{module_id}/{target['object_id']}",
            "tombstone": scenario == "deleted_tombstoned",
        }
    )
    return source


def _observations(
    index: int,
    module_id: str,
    scenario: str,
    source_id: str,
    target: dict[str, Any],
) -> list[dict[str, Any]]:
    observation = sample_record("Observation")
    observation.update(
        {
            "id": f"observation-{index:03d}-a",
            "subject": f"{target['object_type']}/{target['object_id']}",
            "predicate": MODULE_ACTIONS[module_id]["predicate"],
            "value": {"eligible": True, "module_id": module_id},
            "source_record_id": source_id,
            "status": "CURRENT",
        }
    )
    if scenario == "stale":
        stale_at = _parse_time(ORACLE_TIME) - timedelta(seconds=FRESHNESS_SLA_SECONDS + 1)
        observation["observed_at"] = stale_at.isoformat().replace("+00:00", "Z")
    values = [observation]
    if scenario == "conflicting":
        conflicting = copy.deepcopy(observation)
        conflicting["id"] = f"observation-{index:03d}-b"
        conflicting["value"] = {"eligible": False, "module_id": module_id}
        values.append(conflicting)
    return values


def _consent_state(
    index: int,
    module_id: str,
    scenario: str,
    source_id: str,
    target: dict[str, Any],
) -> dict[str, Any]:
    consent = sample_record("ConsentState")
    consent.update(
        {
            "id": f"consent-state-{index:03d}",
            "subject_id": target["object_id"],
            "purpose": f"{module_id}-fixture-evaluation",
            "channel": "INTERNAL_SIMULATOR",
            "source_record_id": source_id,
            "status": "SUPPRESSED" if scenario == "suppressed" else "ALLOWED",
            "suppression_reasons": ["FIXTURE_SUPPRESSION"] if scenario == "suppressed" else [],
        }
    )
    return consent


def _action_attempt(index: int, action_id: str, scenario: str) -> dict[str, Any]:
    attempt = sample_record("ActionAttempt")
    attempt.update(
        {
            "id": f"action-attempt-{index:03d}",
            "action_intent_id": action_id,
            "provider_request_id": f"fixture-request-{index:03d}",
            "ended_at": "2026-07-30T07:30:00Z",
            "status": "AMBIGUOUS" if scenario == "ambiguous_provider_commit" else "SUCCEEDED",
            "ambiguous_commit": scenario == "ambiguous_provider_commit",
        }
    )
    return attempt


def _receipt(
    index: int,
    module_id: str,
    scenario: str,
    action: dict[str, Any],
    attempt: dict[str, Any],
) -> dict[str, Any]:
    receipt = sample_record("Receipt")
    receipt.update(
        {
            "id": f"receipt-{index:03d}",
            "action_intent_id": action["id"],
            "action_attempt_id": attempt["id"],
            "action_fingerprint": action["action_fingerprint"],
            "provider": MODULE_ACTIONS[module_id]["connector"],
            "provider_request_id": attempt["provider_request_id"],
            "provider_object_id": action["target"]["object_id"],
            "provider_object_version": "8",
            "status": "ROLLED_BACK" if scenario == "rollback" else "VERIFIED",
            "rollback_receipt_id": f"receipt-{index:03d}-compensation"
            if scenario == "rollback"
            else None,
            "receipt_fingerprint": "",
        }
    )
    receipt["receipt_fingerprint"] = content_hash(receipt_binding_projection(receipt))
    return receipt


def _outcome(index: int, module_id: str, scenario: str) -> dict[str, Any]:
    outcome = sample_record("Outcome")
    outcome.update(
        {
            "id": f"outcome-{index:03d}",
            "outcome_window_id": f"outcome-window-{index:03d}",
            "metric": f"{module_id.replace('-', '_')}_fixture_outcome",
            "source_record_id": f"source-record-{index:03d}",
            "cohort_id": f"cohort-{index:03d}",
            "status": "INCONCLUSIVE" if scenario == "inconclusive_outcome" else "OBSERVED",
        }
    )
    outcome["outcome_fingerprint"] = content_hash(outcome_binding_projection(outcome))
    return outcome


def _value_entry(
    index: int,
    scenario: str,
    receipt: dict[str, Any],
    outcome: dict[str, Any],
) -> dict[str, Any]:
    value = sample_record("ValueEntry")
    value.update(
        {
            "id": f"value-entry-{index:03d}",
            "outcome_id": outcome["id"],
            "receipt_ids": [receipt["id"]],
            "non_duplication_key": f"fixture-value-{index:03d}",
        }
    )
    if scenario == "refund_reversal":
        value["value_type"] = "REVERSAL"
        value["reverses_value_entry_id"] = f"value-entry-{index:03d}-original"
        value["amount_min"] = "-500.00"
        value["amount_max"] = "0.00"
    return value


def build_fixture(index: int, module_id: str, scenario: str) -> dict[str, Any]:
    fixture_id = f"FX-H01-{index:03d}"
    action = _domain_action(index, module_id, scenario)
    intended_fingerprint = action["action_fingerprint"]
    target = action["target"]
    source = _source_record(index, module_id, scenario, target)
    observations = _observations(index, module_id, scenario, source["id"], target)
    consent = _consent_state(index, module_id, scenario, source["id"], target)

    event = EventEnvelope.sample().to_dict()
    event.update(
        {
            "id": f"event-{index:03d}",
            "source": f"fixture://{module_id}/simulator",
            "type": f"roi.{module_id.replace('-', '_')}.fixture.v1",
            "subject": observations[0]["subject"],
            "correlationid": f"correlation-{index:03d}",
            "causationid": f"causation-{index:03d}",
            "data": observations[0],
        }
    )

    current = ApprovalContext.from_intent(action)
    if scenario == "wrong_tenant":
        current = current.replace(tenant_id="tenant-fixture-other")
    elif scenario == "expired_approval":
        expiry = _parse_time(action["approval_expires_at"])
        current = current.replace(evaluated_at=expiry + timedelta(seconds=1))
    elif scenario == "changed_target":
        current = current.replace(target_hash="sha256:" + "1" * 64)
    elif scenario == "cap_breach":
        current = current.replace(economic_amount="1000.01")

    if scenario == "missing":
        action = copy.deepcopy(action)
        action.pop("payload_hash")

    no_execution = {
        "missing",
        "stale",
        "duplicate",
        "conflicting",
        "deleted_tombstoned",
        "wrong_tenant",
        "suppressed",
        "expired_approval",
        "changed_target",
        "cap_breach",
    }
    attempt = None if scenario in no_execution else _action_attempt(index, action["id"], scenario)
    creates_receipt = scenario in {"normal", "rollback", "refund_reversal", "inconclusive_outcome"}
    receipt = (
        _receipt(index, module_id, scenario, action, attempt)
        if creates_receipt and attempt is not None
        else None
    )
    creates_outcome = scenario in {"normal", "refund_reversal", "inconclusive_outcome"}
    outcome = _outcome(index, module_id, scenario) if creates_outcome else None
    creates_value = scenario in {"normal", "refund_reversal"}
    value_entry = (
        _value_entry(index, scenario, receipt, outcome)
        if creates_value and receipt is not None and outcome is not None
        else None
    )

    fixture = {
        "fixture_id": fixture_id,
        "contract_version": "1.0.0",
        "module_id": module_id,
        "scenario": scenario,
        "synthetic_data_notice": True,
        "input": {
            "oracle_time": ORACLE_TIME,
            "freshness_sla_seconds": FRESHNESS_SLA_SECONDS,
            "event": event,
            "source_records": [source],
            "observations": observations,
            "consent_state": consent,
            "candidate_action_intent": action,
            "intended_action_fingerprint": intended_fingerprint,
            "current_context": {
                "tenant_id": current.tenant_id,
                "payload_hash": current.payload_hash,
                "target_hash": current.target_hash,
                "policy_hash": current.policy_hash,
                "grant_hash": current.grant_hash,
                "actor_id": current.actor_id,
                "economic_amount": current.economic_amount,
                "evaluated_at": current.evaluated_at.isoformat().replace("+00:00", "Z"),
            },
            "prior_action_fingerprints": [intended_fingerprint] if scenario == "duplicate" else [],
            "action_attempts": [attempt] if attempt is not None else [],
            "receipt": receipt,
            "outcome": outcome,
            "value_entry": value_entry,
        },
        "expected": {},
    }
    fixture["expected"] = derive_expected(fixture)
    return fixture


def build_all_fixtures() -> list[dict[str, Any]]:
    return [
        build_fixture(index, module_id, scenario)
        for index, (module_id, scenario) in enumerate(SCENARIO_MATRIX, start=1)
    ]


def replay_fixture(fixture: dict[str, Any]) -> dict[str, Any]:
    if fixture.get("synthetic_data_notice") is not True:
        raise ValueError("fixture must declare synthetic_data_notice=true")
    return {
        "fixture_hash": content_hash(fixture),
        "oracle_result": derive_expected(fixture),
    }
