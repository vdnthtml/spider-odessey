"""Dependency-free strict language models and JSON Schema projections for contract v1."""

from __future__ import annotations

import copy
import json
import math
import re
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, ClassVar, Self, cast

from pydantic import BaseModel, ConfigDict, create_model, model_validator

from .canonical import canonical_text, content_hash
from .state_machine import ACTION_STATES

CONTRACT_VERSION = "1.0.0"
SCHEMA_BASE = "https://contracts.helixar.local/v1"
HASH_PATTERN = r"^sha256:[0-9a-f]{64}$"
RFC3339_PATTERN = re.compile(
    r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}"
    r"(?:\.[0-9]+)?(?:Z|[+-][0-9]{2}:[0-9]{2})$"
)
TIME = "2026-07-30T06:30:00Z"
LATER = "2026-07-30T07:30:00Z"
EXPIRY = "2026-07-31T06:30:00Z"

CLASSIFICATIONS = ["PUBLIC", "INTERNAL", "CONFIDENTIAL", "RESTRICTED"]
PII_CATEGORIES = [
    "NONE",
    "IDENTIFIER",
    "CONTACT",
    "FINANCIAL",
    "BEHAVIORAL",
    "SENSITIVE",
]
MODULE_IDS = [
    "revenue-integrity",
    "lead-recovery",
    "partner-revenue",
    "rfp-deal-desk",
    "deal-resurrection",
    "attribution-control",
    "paid-media-recovery",
    "lifecycle-retention",
    "margin-guard",
    "communication-safety",
]

ACTION_BINDING_FIELDS = frozenset(
    {
        "tenant_id",
        "connector_installation_id",
        "operation",
        "target_hash",
        "payload_hash",
        "policy_hash",
        "grant_hash",
        "approved_by_actor_id",
        "economic_cap",
        "currency",
        "approval_expires_at",
    }
)


def action_binding_projection(intent: dict[str, Any]) -> dict[str, Any]:
    projection = {field: intent[field] for field in sorted(ACTION_BINDING_FIELDS)}
    expiry = projection.get("approval_expires_at")
    if isinstance(expiry, str) and RFC3339_PATTERN.fullmatch(expiry):
        parsed = datetime.fromisoformat(expiry.replace("Z", "+00:00"))
        utc_text = parsed.astimezone(UTC).isoformat(timespec="auto")
        projection["approval_expires_at"] = utc_text.replace("+00:00", "Z")
    return projection


def receipt_binding_projection(receipt: dict[str, Any]) -> dict[str, Any]:
    return {
        field: value for field, value in sorted(receipt.items()) if field != "receipt_fingerprint"
    }


def grant_binding_projection(grant: dict[str, Any]) -> dict[str, Any]:
    return {field: value for field, value in sorted(grant.items()) if field != "grant_hash"}


def outcome_binding_projection(outcome: dict[str, Any]) -> dict[str, Any]:
    return {
        field: value for field, value in sorted(outcome.items()) if field != "outcome_fingerprint"
    }


class ContractValidationError(ValueError):
    """A document does not satisfy the strict language-model contract."""


def string(**extra: Any) -> dict[str, Any]:
    return {"type": "string", "minLength": 1, **extra}


def nullable_string(**extra: Any) -> dict[str, Any]:
    return {"type": ["string", "null"], **extra}


def timestamp() -> dict[str, Any]:
    return string(format="date-time")


def digest() -> dict[str, Any]:
    return string(pattern=HASH_PATTERN)


def decimal_string() -> dict[str, Any]:
    return string(pattern=r"^-?(0|[1-9][0-9]*)(\.[0-9]+)?$")


def array(items: dict[str, Any], **extra: Any) -> dict[str, Any]:
    return {"type": "array", "items": items, **extra}


def object_schema(
    properties: dict[str, Any] | None = None,
    *,
    additional: bool = False,
) -> dict[str, Any]:
    schema: dict[str, Any] = {"type": "object", "additionalProperties": additional}
    if properties is not None:
        schema["properties"] = properties
        schema["required"] = list(properties)
    return schema


RETENTION_SCHEMA = object_schema(
    {
        "policy": string(),
        "category": string(enum=["SHORT", "STANDARD", "EXTENDED", "LEGAL_HOLD"]),
        "delete_after": nullable_string(format="date-time"),
        "legal_hold": {"type": "boolean"},
    }
)

COMMON_FIELDS: dict[str, dict[str, Any]] = {
    "id": string(),
    "tenant_id": string(),
    "schema_version": string(const=CONTRACT_VERSION),
    "created_at": timestamp(),
    "created_by": string(),
    "updated_at": timestamp(),
    "trace_id": string(),
    "concurrency_version": {"type": "integer", "minimum": 1},
    "classification": string(enum=CLASSIFICATIONS),
    "pii": array(string(enum=PII_CATEGORIES), minItems=1, uniqueItems=True),
    "lawful_purpose": string(),
    "retention": RETENTION_SCHEMA,
}

MONEY_CAP = string(pattern=r"^(0|[1-9][0-9]*)(\.[0-9]+)?$")

MODEL_SPECIFIC_FIELDS: dict[str, dict[str, dict[str, Any]]] = {
    "Tenant": {
        "region": string(),
        "retention_policy_id": string(),
        "encryption_key_ref": string(),
        "status": string(enum=["ACTIVE", "SUSPENDED", "CLOSED"]),
    },
    "Actor": {
        "actor_type": string(enum=["HUMAN", "SERVICE", "MODEL"]),
        "principal": string(),
        "role": string(),
        "authentication_assurance": string(enum=["LOW", "MEDIUM", "HIGH"]),
    },
    "ConnectorInstallation": {
        "provider": string(),
        "environment": string(enum=["FIXTURE", "SANDBOX", "SHADOW", "CANARY", "LIVE"]),
        "scopes": array(string(), uniqueItems=True),
        "secret_ref": string(pattern=r"^secret-ref://[A-Za-z0-9._/-]+$"),
        "connector_schema_version": string(),
        "health": string(enum=["HEALTHY", "DEGRADED", "REVOKED", "EXPIRED"]),
        "rate_limits": object_schema(additional=True),
    },
    "CapabilityGrant": {
        "actor_id": string(),
        "connector_installation_id": string(),
        "object_type": string(),
        "operation": string(),
        "fields": array(string(), uniqueItems=True),
        "constraints": object_schema(additional=True),
        "economic_cap": MONEY_CAP,
        "currency": string(pattern=r"^[A-Z]{3}$"),
        "expires_at": timestamp(),
        "approver_actor_id": string(),
        "grant_hash": digest(),
        "status": string(enum=["ACTIVE", "REVOKED", "EXPIRED"]),
    },
    "SourceRecord": {
        "provider": string(),
        "external_id": string(),
        "external_version": string(),
        "event_time": timestamp(),
        "observed_at": timestamp(),
        "payload_hash": digest(),
        "object_uri": string(pattern=r"^fixture://"),
        "tombstone": {"type": "boolean"},
    },
    "Observation": {
        "subject": string(),
        "predicate": string(),
        "value": object_schema(additional=True),
        "source_record_id": string(),
        "event_time": timestamp(),
        "effective_time": timestamp(),
        "observed_at": timestamp(),
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "status": string(enum=["CURRENT", "SUPERSEDED", "INVALIDATED"]),
        "supersedes_observation_id": nullable_string(),
    },
    "EntityLink": {
        "left_id": string(),
        "right_id": string(),
        "method": string(enum=["DETERMINISTIC", "PROBABILISTIC", "HUMAN_REVIEW"]),
        "evidence_refs": array(string(), minItems=1, uniqueItems=True),
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "status": string(enum=["PROPOSED", "CONFIRMED", "REJECTED", "REVERSED"]),
        "reviewer_actor_id": nullable_string(),
    },
    "ConsentState": {
        "subject_id": string(),
        "purpose": string(),
        "channel": string(),
        "jurisdiction": string(),
        "source_record_id": string(),
        "effective_from": timestamp(),
        "effective_until": nullable_string(format="date-time"),
        "status": string(enum=["ALLOWED", "DENIED", "SUPPRESSED", "UNKNOWN"]),
        "suppression_reasons": array(string(), uniqueItems=True),
    },
    "EconomicDefinition": {
        "metric": string(),
        "currency": string(pattern=r"^[A-Z]{3}$"),
        "cost_basis": string(),
        "outcome_window_seconds": {"type": "integer", "minimum": 1},
        "attribution_policy_id": string(),
        "owner_actor_id": string(),
        "value_review_threshold": decimal_string(),
    },
    "Case": {
        "module_id": string(enum=MODULE_IDS),
        "case_type": string(),
        "subject_id": string(),
        "evidence_refs": array(string(), minItems=1, uniqueItems=True),
        "exposure_min": decimal_string(),
        "exposure_max": decimal_string(),
        "currency": string(pattern=r"^[A-Z]{3}$"),
        "status": string(enum=["OPEN", "TRIAGED", "RESOLVED", "DISMISSED"]),
        "sla_due_at": timestamp(),
        "owner_actor_id": string(),
        "reason_codes": array(string(), minItems=1, uniqueItems=True),
    },
    "Recommendation": {
        "case_id": string(),
        "proposed_action": object_schema(additional=True),
        "rule_model_version": string(),
        "rationale": string(),
        "uncertainty": string(),
        "evidence_refs": array(string(), minItems=1, uniqueItems=True),
    },
    "Decision": {
        "target_type": string(),
        "target_id": string(),
        "target_hash": digest(),
        "payload_hash": digest(),
        "policy_hash": digest(),
        "grant_hash": digest(),
        "verdict": string(enum=["ALLOW", "DENY", "ESCALATE"]),
        "conditions": object_schema(additional=True),
        "approved_by_actor_id": string(),
        "economic_cap": MONEY_CAP,
        "approval_expires_at": timestamp(),
        "decided_at": timestamp(),
    },
    "ActionIntent": {
        "case_id": string(),
        "connector_installation_id": string(),
        "operation": string(),
        "target": object_schema(additional=True),
        "target_hash": digest(),
        "payload": object_schema(additional=True),
        "payload_hash": digest(),
        "policy_hash": digest(),
        "grant_hash": digest(),
        "approved_by_actor_id": string(),
        "approval_expires_at": timestamp(),
        "economic_cap": MONEY_CAP,
        "currency": string(pattern=r"^[A-Z]{3}$"),
        "idempotency_key": string(),
        "action_fingerprint": digest(),
        "rollback_plan": string(),
        "state": string(enum=sorted(ACTION_STATES)),
    },
    "ActionAttempt": {
        "action_intent_id": string(),
        "attempt_number": {"type": "integer", "minimum": 1},
        "provider_request_id": nullable_string(),
        "started_at": timestamp(),
        "ended_at": nullable_string(format="date-time"),
        "response_code": {"type": ["integer", "null"]},
        "status": string(enum=["STARTED", "SUCCEEDED", "FAILED", "AMBIGUOUS"]),
        "error_class": nullable_string(),
        "ambiguous_commit": {"type": "boolean"},
    },
    "Receipt": {
        "action_intent_id": string(),
        "action_attempt_id": string(),
        "pre_state": object_schema(additional=True),
        "pre_state_hash": digest(),
        "action_fingerprint": digest(),
        "post_state": object_schema(additional=True),
        "post_state_hash": digest(),
        "provider": string(),
        "provider_request_id": string(),
        "provider_object_id": string(),
        "provider_object_version": string(),
        "verifier_actor_id": string(),
        "verification_method": string(),
        "verified_at": timestamp(),
        "status": string(enum=["VERIFIED", "AMBIGUOUS", "ROLLED_BACK", "FAILED"]),
        "rollback_receipt_id": nullable_string(),
        "receipt_fingerprint": digest(),
    },
    "OutcomeWindow": {
        "action_intent_id": string(),
        "cohort_id": string(),
        "start_at": timestamp(),
        "end_at": timestamp(),
        "target_metric": string(),
        "holdout_cohort_id": nullable_string(),
        "confounders": array(string(), uniqueItems=True),
        "eligibility_rule": string(),
        "frozen_at": timestamp(),
        "window_hash": digest(),
        "status": string(enum=["FROZEN", "OPEN", "CLOSED", "INVALIDATED"]),
    },
    "Outcome": {
        "outcome_window_id": string(),
        "metric": string(),
        "value": decimal_string(),
        "source_record_id": string(),
        "event_time": timestamp(),
        "cohort_id": string(),
        "quality_flags": array(string(), uniqueItems=True),
        "status": string(enum=["OBSERVED", "INCONCLUSIVE", "INVALIDATED"]),
        "outcome_fingerprint": digest(),
    },
    "AttributionClaim": {
        "outcome_ids": array(string(), minItems=1, uniqueItems=True),
        "method": string(),
        "estimate_min": decimal_string(),
        "estimate_max": decimal_string(),
        "confidence_interval_min": decimal_string(),
        "confidence_interval_max": decimal_string(),
        "assumptions": array(string(), minItems=1),
        "evidence_refs": array(string(), minItems=1, uniqueItems=True),
        "status": string(enum=["PROPOSED", "REVIEWED", "REJECTED"]),
        "claim_fingerprint": digest(),
    },
    "ValueEntry": {
        "economic_definition_id": string(),
        "outcome_id": string(),
        "attribution_claim_id": string(),
        "receipt_ids": array(string(), minItems=1, uniqueItems=True),
        "value_type": string(enum=["BENEFIT", "COST", "AVOIDED_LOSS", "REVERSAL"]),
        "amount_min": decimal_string(),
        "amount_max": decimal_string(),
        "currency": string(pattern=r"^[A-Z]{3}$"),
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "policy_hash": digest(),
        "approved_by_actor_id": string(),
        "non_duplication_key": string(),
        "reverses_value_entry_id": nullable_string(),
        "status": string(enum=["PROPOSED", "BOOKED", "REVERSED", "REJECTED"]),
    },
    "Experiment": {
        "hypothesis": string(),
        "unit_type": string(),
        "assignment_rule": string(),
        "exposure_definition": string(),
        "guardrails": array(string(), minItems=1),
        "stopping_rule": string(),
        "economic_definition_id": string(),
        "start_at": timestamp(),
        "end_at": timestamp(),
        "status": string(enum=["DRAFT", "PRE_REGISTERED", "RUNNING", "STOPPED", "COMPLETE"]),
    },
}

EVENT_FIELDS: dict[str, dict[str, Any]] = {
    "specversion": string(const="1.0"),
    "id": string(),
    "source": string(),
    "type": string(pattern=r"^[a-z0-9_.-]+\.v[0-9]+$"),
    "subject": string(),
    "time": timestamp(),
    "observedtime": timestamp(),
    "tenantid": string(),
    "correlationid": string(),
    "causationid": string(),
    "dataschema": string(
        pattern=r"^https://contracts\.helixar\.local/v1/[a-z0-9-]+\.schema\.json$"
    ),
    "schemaversion": string(const=CONTRACT_VERSION),
    "classification": string(enum=CLASSIFICATIONS),
    "pii": array(string(enum=PII_CATEGORIES), minItems=1, uniqueItems=True),
    "lawfulpurpose": string(),
    "retention": RETENTION_SCHEMA,
    "data": object_schema(additional=True),
}

MODULE_MANIFEST_FIELDS = {
    **COMMON_FIELDS,
    "module_id": string(enum=MODULE_IDS),
    "module_version": string(),
    "supported_case_types": array(string(), minItems=1, uniqueItems=True),
    "supported_action_types": array(string(), minItems=1, uniqueItems=True),
    "consumes": array(string(), minItems=1, uniqueItems=True),
    "produces": array(string(), minItems=1, uniqueItems=True),
    "fixture_action_cap": {"type": "integer", "minimum": 0, "maximum": 100},
}

CAPABILITY_ITEM = object_schema(
    {
        "object_type": string(),
        "operations": array(
            string(enum=["READ", "CREATE", "UPDATE", "DELETE", "SEND", "SPEND", "MONEY"]),
            minItems=1,
            uniqueItems=True,
        ),
        "fields": array(string(), uniqueItems=True),
        "reversibility": string(enum=["REVERSIBLE", "COMPENSATABLE", "NOT_REVERSIBLE"]),
        "requires_verification": {"type": "boolean"},
    }
)

CONNECTOR_MANIFEST_FIELDS = {
    **COMMON_FIELDS,
    "connector_id": string(),
    "provider": string(),
    "manifest_version": string(),
    "environment": string(enum=["FIXTURE", "SANDBOX", "SHADOW", "CANARY", "LIVE"]),
    "capabilities": array(CAPABILITY_ITEM, minItems=1),
    "declared_scopes": array(string(), uniqueItems=True),
    "supports_tombstones": {"type": "boolean"},
    "supports_idempotency_key": {"type": "boolean"},
}


def _is_type(value: Any, expected: str) -> bool:
    if expected == "null":
        return value is None
    if expected == "string":
        return isinstance(value, str)
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if expected == "boolean":
        return isinstance(value, bool)
    if expected == "array":
        return isinstance(value, list)
    if expected == "object":
        return isinstance(value, dict)
    return False


def _validate_value(value: Any, schema: dict[str, Any], path: str) -> list[str]:
    errors: list[str] = []
    expected = schema.get("type")
    expected_types = [expected] if isinstance(expected, str) else expected
    if not isinstance(expected_types, list) or not any(
        _is_type(value, item) for item in expected_types
    ):
        return [f"{path}: expected type {expected}"]
    if value is None:
        return errors
    if "const" in schema and value != schema["const"]:
        errors.append(f"{path}: must equal {schema['const']}")
    if "enum" in schema and value not in schema["enum"]:
        errors.append(f"{path}: value is not in enum")
    if isinstance(value, str):
        if len(value) < int(schema.get("minLength", 0)):
            errors.append(f"{path}: string is too short")
        pattern = schema.get("pattern")
        if isinstance(pattern, str) and re.search(pattern, value) is None:
            errors.append(f"{path}: string does not match pattern")
        if schema.get("format") == "date-time":
            try:
                if RFC3339_PATTERN.fullmatch(value) is None:
                    raise ValueError
                parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
                if parsed.tzinfo is None or parsed.utcoffset() is None:
                    raise ValueError
            except ValueError:
                errors.append(f"{path}: invalid RFC3339 date-time")
    if isinstance(value, list):
        minimum = int(schema.get("minItems", 0))
        if len(value) < minimum:
            errors.append(f"{path}: array has fewer than {minimum} items")
        if schema.get("uniqueItems") and len({canonical_text(item) for item in value}) != len(
            value
        ):
            errors.append(f"{path}: array items must be unique")
        item_schema = schema.get("items")
        if isinstance(item_schema, dict):
            for index, item in enumerate(value):
                errors.extend(_validate_value(item, item_schema, f"{path}[{index}]"))
    if isinstance(value, dict):
        properties = schema.get("properties")
        if isinstance(properties, dict):
            required = schema.get("required", [])
            for name in required:
                if name not in value:
                    errors.append(f"{path}.{name}: required field is missing")
            if schema.get("additionalProperties") is False:
                for name in value.keys() - properties.keys():
                    errors.append(f"{path}.{name}: unknown field")
            for name, item in value.items():
                child_schema = properties.get(name)
                if isinstance(child_schema, dict):
                    errors.extend(_validate_value(item, child_schema, f"{path}.{name}"))
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if isinstance(value, float) and not math.isfinite(value):
            return [f"{path}: number must be finite"]
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: number is below minimum")
        if "maximum" in schema and value > schema["maximum"]:
            errors.append(f"{path}: number is above maximum")
    return errors


def _reject_json_constant(value: str) -> None:
    raise ContractValidationError(f"non-standard JSON constant is forbidden: {value}")


def _strict_json_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ContractValidationError(f"duplicate JSON object key: {key}")
        result[key] = value
    return result


class StrictLanguageModel:
    MODEL_NAME: ClassVar[str]
    FIELD_SPECS: ClassVar[dict[str, dict[str, Any]]]

    def __init__(self, data: dict[str, Any]) -> None:
        if not isinstance(data, dict):
            raise ContractValidationError(f"{self.MODEL_NAME}: expected object")
        errors: list[str] = []
        for field in self.FIELD_SPECS:
            if field not in data:
                errors.append(f"{self.MODEL_NAME}.{field}: required field is missing")
        for field in data.keys() - self.FIELD_SPECS.keys():
            errors.append(f"{self.MODEL_NAME}.{field}: unknown field")
        for field, value in data.items():
            field_schema = self.FIELD_SPECS.get(field)
            if field_schema is not None:
                errors.extend(_validate_value(value, field_schema, f"{self.MODEL_NAME}.{field}"))
        pii = data.get("pii")
        if isinstance(pii, list) and "NONE" in pii and len(pii) != 1:
            errors.append(f"{self.MODEL_NAME}.pii: NONE cannot be combined with other categories")
        errors.extend(type(self)._semantic_errors(data))
        if errors:
            raise ContractValidationError("; ".join(errors))
        self._data = copy.deepcopy(data)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Self:
        return cls(data)

    @classmethod
    def from_json(cls, value: str) -> Self:
        try:
            decoded = json.loads(
                value,
                parse_constant=_reject_json_constant,
                object_pairs_hook=_strict_json_object,
            )
        except (json.JSONDecodeError, ContractValidationError) as exc:
            raise ContractValidationError(f"{cls.MODEL_NAME}: invalid strict JSON: {exc}") from exc
        if not isinstance(decoded, dict):
            raise ContractValidationError(f"{cls.MODEL_NAME}: expected JSON object")
        return cls.from_dict(decoded)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        return []

    @classmethod
    def json_schema(cls) -> dict[str, Any]:
        slug = re.sub(r"(?<!^)(?=[A-Z])", "-", cls.MODEL_NAME).lower()
        return {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "$id": f"{SCHEMA_BASE}/{slug}.schema.json",
            "title": cls.MODEL_NAME,
            "type": "object",
            "additionalProperties": False,
            "properties": copy.deepcopy(cls.FIELD_SPECS),
            "required": list(cls.FIELD_SPECS),
        }

    def to_dict(self) -> dict[str, Any]:
        return copy.deepcopy(self._data)

    def to_json(self) -> str:
        return canonical_text(self._data)

    def __eq__(self, other: object) -> bool:
        return (
            isinstance(other, StrictLanguageModel)
            and type(self) is type(other)
            and self._data == other._data
        )

    def __repr__(self) -> str:
        return f"{self.MODEL_NAME}({self._data!r})"


class ContractModel(StrictLanguageModel):
    @classmethod
    def _fields_for(cls, name: str) -> dict[str, dict[str, Any]]:
        return {**COMMON_FIELDS, **MODEL_SPECIFIC_FIELDS[name]}


class Tenant(ContractModel):
    MODEL_NAME = "Tenant"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class Actor(ContractModel):
    MODEL_NAME = "Actor"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class ConnectorInstallation(ContractModel):
    MODEL_NAME = "ConnectorInstallation"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class CapabilityGrant(ContractModel):
    MODEL_NAME = "CapabilityGrant"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        if set(cls.FIELD_SPECS).issubset(data):
            if data.get("grant_hash") != content_hash(grant_binding_projection(data)):
                return ["CapabilityGrant.grant_hash: binding projection mismatch"]
        return []


class SourceRecord(ContractModel):
    MODEL_NAME = "SourceRecord"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class Observation(ContractModel):
    MODEL_NAME = "Observation"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class EntityLink(ContractModel):
    MODEL_NAME = "EntityLink"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class ConsentState(ContractModel):
    MODEL_NAME = "ConsentState"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class EconomicDefinition(ContractModel):
    MODEL_NAME = "EconomicDefinition"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class Case(ContractModel):
    MODEL_NAME = "Case"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class Recommendation(ContractModel):
    MODEL_NAME = "Recommendation"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class Decision(ContractModel):
    MODEL_NAME = "Decision"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class ActionIntent(ContractModel):
    MODEL_NAME = "ActionIntent"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        errors: list[str] = []
        if "target" in data and data.get("target_hash") != content_hash(data["target"]):
            errors.append("ActionIntent.target_hash: does not match target")
        if "payload" in data and data.get("payload_hash") != content_hash(data["payload"]):
            errors.append("ActionIntent.payload_hash: does not match payload")
        if ACTION_BINDING_FIELDS.issubset(data):
            projection = action_binding_projection(data)
            if data.get("action_fingerprint") != content_hash(projection):
                errors.append("ActionIntent.action_fingerprint: binding projection mismatch")
        return errors


class ActionAttempt(ContractModel):
    MODEL_NAME = "ActionAttempt"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class Receipt(ContractModel):
    MODEL_NAME = "Receipt"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        errors: list[str] = []
        if "pre_state" in data and data.get("pre_state_hash") != content_hash(data["pre_state"]):
            errors.append("Receipt.pre_state_hash: does not match pre_state")
        if "post_state" in data and data.get("post_state_hash") != content_hash(data["post_state"]):
            errors.append("Receipt.post_state_hash: does not match post_state")
        if set(cls.FIELD_SPECS).issubset(data):
            projection = receipt_binding_projection(data)
            if data.get("receipt_fingerprint") != content_hash(projection):
                errors.append("Receipt.receipt_fingerprint: binding projection mismatch")
        return errors


class OutcomeWindow(ContractModel):
    MODEL_NAME = "OutcomeWindow"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        fields = {
            "action_intent_id",
            "cohort_id",
            "start_at",
            "end_at",
            "target_metric",
            "holdout_cohort_id",
            "confounders",
            "eligibility_rule",
        }
        if fields.issubset(data):
            projection = {field: data[field] for field in sorted(fields)}
            if data.get("window_hash") != content_hash(projection):
                return ["OutcomeWindow.window_hash: binding projection mismatch"]
        return []


class Outcome(ContractModel):
    MODEL_NAME = "Outcome"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        if set(cls.FIELD_SPECS).issubset(data):
            if data.get("outcome_fingerprint") != content_hash(outcome_binding_projection(data)):
                return ["Outcome.outcome_fingerprint: binding projection mismatch"]
        return []


class AttributionClaim(ContractModel):
    MODEL_NAME = "AttributionClaim"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        fields = {
            "outcome_ids",
            "method",
            "estimate_min",
            "estimate_max",
            "confidence_interval_min",
            "confidence_interval_max",
            "assumptions",
            "evidence_refs",
        }
        if fields.issubset(data):
            projection = {field: data[field] for field in sorted(fields)}
            if data.get("claim_fingerprint") != content_hash(projection):
                return ["AttributionClaim.claim_fingerprint: binding projection mismatch"]
        return []


class ValueEntry(ContractModel):
    MODEL_NAME = "ValueEntry"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        errors: list[str] = []
        if data.get("value_type") == "REVERSAL" and not data.get("reverses_value_entry_id"):
            errors.append("ValueEntry.reverses_value_entry_id: required for reversal")
        if data.get("value_type") != "REVERSAL" and data.get("reverses_value_entry_id") is not None:
            errors.append("ValueEntry.reverses_value_entry_id: only valid for reversal")
        try:
            if Decimal(str(data["amount_min"])) > Decimal(str(data["amount_max"])):
                errors.append("ValueEntry.amount_min: must not exceed amount_max")
        except (KeyError, InvalidOperation):
            pass
        return errors


class Experiment(ContractModel):
    MODEL_NAME = "Experiment"
    FIELD_SPECS = ContractModel._fields_for(MODEL_NAME)


class EventEnvelope(StrictLanguageModel):
    MODEL_NAME = "EventEnvelope"
    FIELD_SPECS = EVENT_FIELDS

    @classmethod
    def _semantic_errors(cls, data: dict[str, Any]) -> list[str]:
        errors: list[str] = []
        dataschema = data.get("dataschema")
        payload = data.get("data")
        if not isinstance(dataschema, str) or not isinstance(payload, dict):
            return errors
        schema_name = dataschema.rsplit("/", 1)[-1].removesuffix(".schema.json")
        model_by_slug = {
            re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower(): model
            for name, model in MODEL_CLASSES.items()
        }
        model = model_by_slug.get(schema_name)
        if model is None:
            errors.append("EventEnvelope.dataschema: unsupported canonical payload schema")
            return errors
        try:
            model.from_dict(payload)
        except ContractValidationError as exc:
            errors.append(f"EventEnvelope.data: does not satisfy dataschema: {exc}")
            return errors
        envelope_bindings = {
            "tenantid": "tenant_id",
            "classification": "classification",
            "pii": "pii",
            "lawfulpurpose": "lawful_purpose",
            "retention": "retention",
        }
        for envelope_field, payload_field in envelope_bindings.items():
            if data.get(envelope_field) != payload.get(payload_field):
                errors.append(
                    f"EventEnvelope.{envelope_field}: does not match data.{payload_field}"
                )
        return errors

    @classmethod
    def sample(cls) -> EventEnvelope:
        return cls.from_dict(
            {
                "specversion": "1.0",
                "id": "event-001",
                "source": "fixture://hubspot/installation-001",
                "type": "crm.lead.owner_changed.v1",
                "subject": "lead/lead-001",
                "time": TIME,
                "observedtime": LATER,
                "tenantid": "tenant-fixture-001",
                "correlationid": "correlation-001",
                "causationid": "event-root-001",
                "dataschema": f"{SCHEMA_BASE}/observation.schema.json",
                "schemaversion": CONTRACT_VERSION,
                "classification": "CONFIDENTIAL",
                "pii": ["IDENTIFIER"],
                "lawfulpurpose": "fixture-contract-verification",
                "retention": sample_retention(),
                "data": sample_record("Observation"),
            }
        )


class ModuleManifest(ContractModel):
    MODEL_NAME = "ModuleManifest"
    FIELD_SPECS = MODULE_MANIFEST_FIELDS


class ConnectorCapabilityManifest(ContractModel):
    MODEL_NAME = "ConnectorCapabilityManifest"
    FIELD_SPECS = CONNECTOR_MANIFEST_FIELDS


MODEL_CLASSES: dict[str, type[ContractModel]] = {
    model.MODEL_NAME: model
    for model in (
        Tenant,
        Actor,
        ConnectorInstallation,
        CapabilityGrant,
        SourceRecord,
        Observation,
        EntityLink,
        ConsentState,
        EconomicDefinition,
        Case,
        Recommendation,
        Decision,
        ActionIntent,
        ActionAttempt,
        Receipt,
        OutcomeWindow,
        Outcome,
        AttributionClaim,
        ValueEntry,
        Experiment,
    )
}


class PydanticContractModel(BaseModel):
    """Pydantic v2 facade backed by the exact shared-contract validator."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    contract_model: ClassVar[type[StrictLanguageModel]]

    @model_validator(mode="after")
    def validate_exact_contract(self) -> Self:
        self.contract_model.from_dict(self.model_dump(mode="python"))
        return self


def _build_pydantic_model(
    contract_model: type[StrictLanguageModel],
) -> type[PydanticContractModel]:
    fields = {name: (Any, ...) for name in contract_model.FIELD_SPECS}
    dynamic_model = create_model(
        f"{contract_model.MODEL_NAME}Model",
        __base__=PydanticContractModel,
        **fields,
    )  # type: ignore[call-overload]
    dynamic_model.contract_model = contract_model
    return cast(type[PydanticContractModel], dynamic_model)


PYDANTIC_CONTRACT_CLASSES: tuple[type[StrictLanguageModel], ...] = (
    *MODEL_CLASSES.values(),
    EventEnvelope,
    ModuleManifest,
    ConnectorCapabilityManifest,
)
PYDANTIC_MODEL_CLASSES: dict[str, type[PydanticContractModel]] = {
    contract_model.MODEL_NAME: _build_pydantic_model(contract_model)
    for contract_model in PYDANTIC_CONTRACT_CLASSES
}


def sample_retention() -> dict[str, Any]:
    return {
        "policy": "fixture-standard-v1",
        "category": "STANDARD",
        "delete_after": "2027-07-30T06:30:00Z",
        "legal_hold": False,
    }


def _base(name: str) -> dict[str, Any]:
    slug = re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower()
    return {
        "id": f"{slug}-001",
        "tenant_id": "tenant-fixture-001",
        "schema_version": CONTRACT_VERSION,
        "created_at": TIME,
        "created_by": "actor-system",
        "updated_at": TIME,
        "trace_id": "trace-001",
        "concurrency_version": 1,
        "classification": "CONFIDENTIAL",
        "pii": ["IDENTIFIER"],
        "lawful_purpose": "fixture-contract-verification",
        "retention": sample_retention(),
    }


def sample_record(name: str) -> dict[str, Any]:
    if name not in MODEL_CLASSES:
        raise KeyError(name)
    record = _base(name)
    hash_a = "sha256:" + "a" * 64
    hash_b = "sha256:" + "b" * 64
    hash_c = "sha256:" + "c" * 64
    hash_d = "sha256:" + "d" * 64
    values: dict[str, dict[str, Any]] = {
        "Tenant": {
            "region": "local-fixture",
            "retention_policy_id": "fixture-standard-v1",
            "encryption_key_ref": "key-ref://fixture/tenant-001",
            "status": "ACTIVE",
        },
        "Actor": {
            "actor_type": "HUMAN",
            "principal": "fixture-operator",
            "role": "REVOPS_APPROVER",
            "authentication_assurance": "HIGH",
        },
        "ConnectorInstallation": {
            "provider": "hubspot-simulator",
            "environment": "FIXTURE",
            "scopes": ["crm.objects.contacts.read"],
            "secret_ref": "secret-ref://fixture/none",  # pragma: allowlist secret
            "connector_schema_version": "1.0.0",
            "health": "HEALTHY",
            "rate_limits": {"per_minute": 100},
        },
        "CapabilityGrant": {
            "actor_id": "actor-system",
            "connector_installation_id": "connector-installation-001",
            "object_type": "lead",
            "operation": "ASSIGN_OWNER_SIMULATION",
            "fields": ["owner_id"],
            "constraints": {"environment": "FIXTURE"},
            "economic_cap": "1000.00",
            "currency": "USD",
            "expires_at": EXPIRY,
            "approver_actor_id": "actor-approver",
            "grant_hash": hash_d,
            "status": "ACTIVE",
        },
        "SourceRecord": {
            "provider": "hubspot-simulator",
            "external_id": "lead-001",
            "external_version": "7",
            "event_time": TIME,
            "observed_at": LATER,
            "payload_hash": hash_a,
            "object_uri": "fixture://source/lead-001",
            "tombstone": False,
        },
        "Observation": {
            "subject": "lead-001",
            "predicate": "owner_id",
            "value": {"owner_id": "actor-owner"},
            "source_record_id": "source-record-001",
            "event_time": TIME,
            "effective_time": TIME,
            "observed_at": LATER,
            "confidence": 1.0,
            "status": "CURRENT",
            "supersedes_observation_id": None,
        },
        "EntityLink": {
            "left_id": "lead-001",
            "right_id": "contact-001",
            "method": "DETERMINISTIC",
            "evidence_refs": ["source-record-001"],
            "confidence": 1.0,
            "status": "CONFIRMED",
            "reviewer_actor_id": "actor-reviewer",
        },
        "ConsentState": {
            "subject_id": "contact-001",
            "purpose": "sales-follow-up",
            "channel": "internal-task",
            "jurisdiction": "fixture",
            "source_record_id": "source-record-001",
            "effective_from": TIME,
            "effective_until": EXPIRY,
            "status": "ALLOWED",
            "suppression_reasons": [],
        },
        "EconomicDefinition": {
            "metric": "qualified_meeting_held",
            "currency": "USD",
            "cost_basis": "fixture-declared-v1",
            "outcome_window_seconds": 1209600,
            "attribution_policy_id": "attribution-policy-001",
            "owner_actor_id": "actor-finance",
            "value_review_threshold": "1000.00",
        },
        "Case": {
            "module_id": "revenue-integrity",
            "case_type": "MISSING_OWNER",
            "subject_id": "lead-001",
            "evidence_refs": ["observation-001"],
            "exposure_min": "100.00",
            "exposure_max": "500.00",
            "currency": "USD",
            "status": "OPEN",
            "sla_due_at": EXPIRY,
            "owner_actor_id": "actor-owner",
            "reason_codes": ["OWNER_MISSING"],
        },
        "Recommendation": {
            "case_id": "case-001",
            "proposed_action": {"operation": "ASSIGN_OWNER_SIMULATION"},
            "rule_model_version": "fixture-rule-v1",
            "rationale": "Synthetic routing invariant is satisfied.",
            "uncertainty": "No business verdict asserted.",
            "evidence_refs": ["observation-001"],
        },
        "Decision": {
            "target_type": "ActionIntent",
            "target_id": "action-intent-001",
            "target_hash": hash_b,
            "payload_hash": hash_a,
            "policy_hash": hash_c,
            "grant_hash": hash_d,
            "verdict": "ALLOW",
            "conditions": {"environment": "FIXTURE"},
            "approved_by_actor_id": "actor-approver",
            "economic_cap": "1000.00",
            "approval_expires_at": EXPIRY,
            "decided_at": TIME,
        },
        "ActionAttempt": {
            "action_intent_id": "action-intent-001",
            "attempt_number": 1,
            "provider_request_id": "fixture-request-001",
            "started_at": TIME,
            "ended_at": LATER,
            "response_code": 200,
            "status": "SUCCEEDED",
            "error_class": None,
            "ambiguous_commit": False,
        },
        "Outcome": {
            "outcome_window_id": "outcome-window-001",
            "metric": "qualified_meeting_held",
            "value": "1",
            "source_record_id": "source-record-outcome-001",
            "event_time": LATER,
            "cohort_id": "cohort-001",
            "quality_flags": [],
            "status": "OBSERVED",
            "outcome_fingerprint": "",
        },
        "Experiment": {
            "hypothesis": "Fixture repair changes the declared outcome.",
            "unit_type": "lead",
            "assignment_rule": "deterministic-fixture-assignment-v1",
            "exposure_definition": "verified fixture receipt",
            "guardrails": ["no_external_effect"],
            "stopping_rule": "fixed synthetic window",
            "economic_definition_id": "economic-definition-001",
            "start_at": TIME,
            "end_at": EXPIRY,
            "status": "PRE_REGISTERED",
        },
    }
    target = {"object_type": "lead", "object_id": "lead-001", "version": "7"}
    payload = {"owner_id": "actor-owner"}
    if name == "ActionIntent":
        record.update(
            {
                "case_id": "case-001",
                "connector_installation_id": "connector-installation-001",
                "operation": "ASSIGN_OWNER_SIMULATION",
                "target": target,
                "target_hash": content_hash(target),
                "payload": payload,
                "payload_hash": content_hash(payload),
                "policy_hash": hash_c,
                "grant_hash": hash_d,
                "approved_by_actor_id": "actor-approver",
                "approval_expires_at": EXPIRY,
                "economic_cap": "1000.00",
                "currency": "USD",
                "idempotency_key": "fixture-action-001",
                "action_fingerprint": "",
                "rollback_plan": "restore owner from verified pre-state",
                "state": "APPROVED",
            }
        )
        record["action_fingerprint"] = content_hash(action_binding_projection(record))
        return record
    if name == "Receipt":
        pre_state = {"owner_id": None, "version": "7"}
        post_state = {"owner_id": "actor-owner", "version": "8"}
        action_intent = sample_record("ActionIntent")
        record.update(
            {
                "action_intent_id": "action-intent-001",
                "action_attempt_id": "action-attempt-001",
                "pre_state": pre_state,
                "pre_state_hash": content_hash(pre_state),
                "action_fingerprint": action_intent["action_fingerprint"],
                "post_state": post_state,
                "post_state_hash": content_hash(post_state),
                "provider": "hubspot-simulator",
                "provider_request_id": "fixture-request-001",
                "provider_object_id": "lead-001",
                "provider_object_version": "8",
                "verifier_actor_id": "actor-verifier",
                "verification_method": "fixture-read-after-write",
                "verified_at": LATER,
                "status": "VERIFIED",
                "rollback_receipt_id": None,
                "receipt_fingerprint": "",
            }
        )
        record["receipt_fingerprint"] = content_hash(receipt_binding_projection(record))
        return record
    if name == "OutcomeWindow":
        projection = {
            "action_intent_id": "action-intent-001",
            "cohort_id": "cohort-001",
            "start_at": LATER,
            "end_at": EXPIRY,
            "target_metric": "qualified_meeting_held",
            "holdout_cohort_id": "cohort-holdout-001",
            "confounders": ["fixture-only"],
            "eligibility_rule": "verified receipt required",
        }
        record.update(
            {
                **projection,
                "frozen_at": TIME,
                "window_hash": content_hash(projection),
                "status": "FROZEN",
            }
        )
        return record
    if name == "AttributionClaim":
        projection = {
            "outcome_ids": ["outcome-001"],
            "method": "fixture-observational",
            "estimate_min": "0.00",
            "estimate_max": "500.00",
            "confidence_interval_min": "0.00",
            "confidence_interval_max": "500.00",
            "assumptions": ["synthetic-data-only"],
            "evidence_refs": ["outcome-001"],
        }
        record.update(
            {
                **projection,
                "status": "PROPOSED",
                "claim_fingerprint": content_hash(projection),
            }
        )
        return record
    if name == "ValueEntry":
        record.update(
            {
                "economic_definition_id": "economic-definition-001",
                "outcome_id": "outcome-001",
                "attribution_claim_id": "attribution-claim-001",
                "receipt_ids": ["receipt-001"],
                "value_type": "BENEFIT",
                "amount_min": "0.00",
                "amount_max": "500.00",
                "currency": "USD",
                "confidence": 0.5,
                "policy_hash": hash_c,
                "approved_by_actor_id": "actor-finance",
                "non_duplication_key": "fixture-value-001",
                "reverses_value_entry_id": None,
                "status": "PROPOSED",
            }
        )
        return record
    record.update(values[name])
    if name == "CapabilityGrant":
        record["grant_hash"] = content_hash(grant_binding_projection(record))
    if name == "Outcome":
        record["outcome_fingerprint"] = content_hash(outcome_binding_projection(record))
    return record


def sample_module_manifest() -> dict[str, Any]:
    record = _base("ModuleManifest")
    record.update(
        {
            "module_id": "revenue-integrity",
            "module_version": CONTRACT_VERSION,
            "supported_case_types": ["MISSING_OWNER"],
            "supported_action_types": ["INTERNAL_TASK_SIMULATION"],
            "consumes": [f"{SCHEMA_BASE}/event-envelope.schema.json"],
            "produces": [f"{SCHEMA_BASE}/case.schema.json"],
            "fixture_action_cap": 50,
        }
    )
    return record


def sample_connector_manifest() -> dict[str, Any]:
    record = _base("ConnectorCapabilityManifest")
    record.update(
        {
            "connector_id": "hubspot-simulator",
            "provider": "hubspot-simulator",
            "manifest_version": CONTRACT_VERSION,
            "environment": "FIXTURE",
            "capabilities": [
                {
                    "object_type": "internal_task",
                    "operations": ["READ", "CREATE"],
                    "fields": ["owner_id", "reason_code"],
                    "reversibility": "REVERSIBLE",
                    "requires_verification": True,
                }
            ],
            "declared_scopes": ["fixture.internal_task"],
            "supports_tombstones": True,
            "supports_idempotency_key": True,
        }
    )
    return record
