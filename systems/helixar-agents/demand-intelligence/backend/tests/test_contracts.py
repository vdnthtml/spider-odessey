from __future__ import annotations

from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from app.contracts import (
    ApprovalDecision,
    DecisionKind,
    DemandBet,
    ErrorEnvelope,
    ExecutionReceipt,
    MetricEvent,
    PainCluster,
    PainEvidence,
    Signal,
)

NOW = datetime(2026, 7, 12, tzinfo=UTC)


def test_all_required_contracts_publish_versioned_json_schemas() -> None:
    models = [
        Signal,
        PainEvidence,
        PainCluster,
        DemandBet,
        ApprovalDecision,
        ExecutionReceipt,
        MetricEvent,
    ]
    for model in models:
        schema = model.model_json_schema()
        assert "contract_version" in schema["properties"]
        assert schema["additionalProperties"] is False


def test_contracts_reject_unknown_fields_and_naive_timestamps() -> None:
    with pytest.raises(ValidationError):
        Signal.model_validate({"signal_id": "s", "created_at": NOW, "surprise": True})
    with pytest.raises(ValidationError, match="timezone"):
        MetricEvent(
            metric_event_id="m",
            run_id="r",
            metric_name="coverage",
            value=1,
            unit="ratio",
            window="run",
            scope="all",
            measured_at=datetime(2026, 7, 12),
        )


def test_forward_incompatible_enum_fails_safely() -> None:
    with pytest.raises(ValidationError):
        ApprovalDecision(
            decision_id="d",
            bet_id="b",
            decision="ship_it",
            rationale="not a valid boundary",
            reviewer_ref="reviewer:test",
            idempotency_key="idem",
            created_at=NOW,
            prior_state="candidate",
            new_state="approved",
        )
    assert {item.value for item in DecisionKind} == {"approve", "reject", "hold"}


def test_error_envelope_is_safe_and_has_no_raw_exception_or_pii_fields() -> None:
    envelope = ErrorEnvelope(error_code="NOT_FOUND", message="Resource not found", retryable=False)
    payload = envelope.model_dump(mode="json")
    assert payload["contract_version"] == "demand-intelligence.v1-draft"
    assert "traceback" not in payload
    assert "exception" not in payload
    assert set(payload) <= {
        "contract_version",
        "error_code",
        "message",
        "run_id",
        "receipt_id",
        "retryable",
        "details",
    }
