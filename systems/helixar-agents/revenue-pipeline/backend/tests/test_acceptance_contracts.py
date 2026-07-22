from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel, ValidationError

from app.contracts import (
    Account,
    ActionRecommendation,
    ApprovalDecision,
    AttributionEstimate,
    ConsentRecord,
    ContactRef,
    CostEvent,
    ExecutionReceipt,
    IntentSignal,
    MetricEvent,
    Opportunity,
    Outcome,
    RevenueEvent,
    SourceRef,
    Touchpoint,
    UnitEconomics,
)
from app.main import app
from app.storage import Store

NOW = datetime(2026, 7, 12, 12, tzinfo=UTC)
SRC = SourceRef(
    connector_id="fixture",
    adapter_name="fixture_loader",
    adapter_version="1.0.0",
    source_object_type="test",
    source_object_id_token="SYN-SRC-001",
    source_updated_at=NOW,
    party_class="synthetic",
    payload_digest="a" * 64,
)
BASE = {
    "id": "SYN-001",
    "tenant_id": "TENANT-A",
    "created_at": NOW,
    "observed_at": NOW,
    "ingested_at": NOW,
    "source_ref": SRC,
    "content_digest": "b" * 64,
}


def test_required_phase0_contracts_are_strict_and_pseudonymous() -> None:
    models: list[type[BaseModel]] = [
        Account,
        ContactRef,
        ConsentRecord,
        Touchpoint,
        IntentSignal,
        Opportunity,
        ActionRecommendation,
        ApprovalDecision,
        Outcome,
        RevenueEvent,
        CostEvent,
        AttributionEstimate,
        UnitEconomics,
        ExecutionReceipt,
        MetricEvent,
    ]
    assert all(model.model_config.get("extra") == "forbid" for model in models)
    with pytest.raises(ValidationError):
        Account.model_validate({**BASE, "display_label": "Synthetic Atlas", "email": "REDACTED"})
    with pytest.raises(ValidationError):
        Account.model_validate(
            {**BASE, "created_at": datetime(2026, 7, 12, 12), "display_label": "Synthetic Atlas"}
        )


def test_store_is_append_only_persistent_and_tenant_scoped(tmp_path: Path) -> None:
    path = tmp_path / "ledger.sqlite3"
    first = Store(path)
    receipt = {
        "receipt_id": "RCP-001",
        "tenant_id": "TENANT-A",
        "operation": "fixture_test",
        "external_effect": False,
    }
    complete = first.append_receipt(receipt)
    second = Store(path)
    assert second.list_receipts("TENANT-A") == [complete]
    assert second.list_receipts("TENANT-B") == []
    assert second.append_receipt(receipt) == complete
    assert second.list_receipts("TENANT-A") == [complete]


def test_all_data_routes_fail_closed_for_wrong_and_missing_tenant() -> None:
    client = TestClient(app)
    for path in [
        "/api/v1/overview",
        "/api/v1/opportunities",
        "/api/v1/recommendations",
        "/api/v1/data-health",
        "/api/v1/receipts",
    ]:
        assert client.get(path).status_code == 400
    assert client.get("/api/v1/overview", headers={"X-Tenant-ID": "TENANT-B"}).json()["kpis"] == []
    assert (
        client.get(
            "/api/v1/attribution-runs/NONEXISTENT", headers={"X-Tenant-ID": "TENANT-B"}
        ).status_code
        == 404
    )
    assert (
        client.get(
            "/api/v1/economics-runs/NONEXISTENT", headers={"X-Tenant-ID": "TENANT-B"}
        ).status_code
        == 404
    )


def test_all_persisted_receipts_are_complete_and_external_effect_false() -> None:
    client = TestClient(app)
    headers = {"X-Tenant-ID": "TENANT-A"}
    client.post("/api/v1/demo/reset", headers=headers)
    client.post("/api/v1/attribution-runs", headers=headers)
    client.post("/api/v1/economics-runs", headers=headers)
    receipts = client.get("/api/v1/receipts", headers=headers).json()
    assert receipts
    required = {
        "receipt_id",
        "tenant_id",
        "operation",
        "actor_type",
        "actor_id_token",
        "started_at",
        "completed_at",
        "policy_snapshot_id",
        "correlation_id",
        "external_effect",
    }
    assert all(required <= receipt.keys() for receipt in receipts)
    assert all(receipt["external_effect"] is False for receipt in receipts)
