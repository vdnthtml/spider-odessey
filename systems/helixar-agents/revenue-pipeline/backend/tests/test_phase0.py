from decimal import Decimal
import json
from pathlib import Path
import socket

import pytest
from fastapi.testclient import TestClient
from hypothesis import given, strategies as st

from app.domain import attribution, economics, evaluate_fixture
from app.main import app, store

EXPECTED = {
    "FX-RP-01": "ready_for_review",
    "FX-RP-02": "duplicate",
    "FX-RP-03": "verify_consent",
    "FX-RP-04": "blocked_consent_unknown",
    "FX-RP-05": "no_qualified_recommendation",
    "FX-RP-06": "open_alone_insufficient",
    "FX-RP-07": "stale",
    "FX-RP-08": "identity_conflict",
    "FX-RP-09": "no_action",
    "FX-RP-10": "stale_version",
    "FX-RP-11": "reconciled",
    "FX-RP-12": "bot_excluded",
    "FX-RP-13": "immutable_new_snapshot",
    "FX-RP-14": "pipeline_only",
    "FX-RP-15": "net_cash_8700",
    "FX-RP-16": "roi_range",
    "FX-RP-17": "insufficient_data",
    "FX-RP-18": "mixed_currency",
    "FX-RP-19": "idempotent",
    "FX-RP-20": "stage_regression",
    "FX-RP-21": "tenant_isolated",
    "FX-RP-22": "invalidated",
    "FX-RP-23": "route_absent",
    "FX-RP-24": "intentional_empty",
    "FX-RP-25": "canonical_merge",
    "FX-RP-26": "outcome_pending",
    "FX-RP-27": "rejected",
    "FX-RP-28": "partial_stale",
    "FX-RP-29": "retire_candidate",
}


@pytest.mark.parametrize(("fixture_id", "expected"), EXPECTED.items())
def test_all_29_golden_fixtures(fixture_id: str, expected: str) -> None:
    result = evaluate_fixture(fixture_id)
    assert result["outcome"] == expected
    assert result["external_effect"] is False
    golden = Path(f"fixtures/revenue_pipeline/golden/{fixture_id}.json")
    assert json.loads(golden.read_text()) == result


def test_janus_exact_minor_unit_reconciliation() -> None:
    result = attribution(Decimal("12000"), [("A", 60), ("B", 30), ("C", 0)])
    assert result["first"] == {"A": "12000.00", "B": "0.00", "C": "0.00"}
    assert result["last"] == {"A": "0.00", "B": "0.00", "C": "12000.00"}
    assert result["linear"] == {"A": "4000.00", "B": "4000.00", "C": "4000.00"}
    assert result["time_decay"] == {"A": "1714.29", "B": "3428.57", "C": "6857.14"}
    for credits in result.values():
        assert sum(map(Decimal, credits.values())) == Decimal("12000.00")


def test_dhan_decimal_ranges_and_fail_closed() -> None:
    assert economics((Decimal("3000"), Decimal("5000"), Decimal("8000")), Decimal("4000"))[
        "roi"
    ] == ["-0.25", "0.25", "1.00"]
    assert economics((Decimal("1"),) * 3, Decimal("0"))["decision"] == "insufficient_data"


@given(
    st.decimals(min_value=0, max_value=1_000_000, places=2), st.integers(min_value=1, max_value=8)
)
def test_attribution_property_reconciles(amount: Decimal, count: int) -> None:
    touches = [(str(i), i) for i in range(count)]
    for credits in attribution(amount, touches).values():
        assert sum(map(Decimal, credits.values())) == amount.quantize(Decimal("0.01"))


def test_api_tenant_isolation_decision_idempotency_and_no_routes() -> None:
    c = TestClient(app)
    c.post("/api/v1/demo/reset", headers={"X-Tenant-ID": "TENANT-A"})
    assert c.get("/health").json()["analysis_only_no_outbound"] is True
    assert (
        c.get("/api/v1/opportunities/SYN-OPP-001", headers={"X-Tenant-ID": "TENANT-B"}).status_code
        == 404
    )
    decision = {
        "expected_version": 1,
        "decision": "approved_for_simulation",
        "reason_code": "evidence_sufficient",
        "operator_id_token": "OP-01",
    }
    first = c.post(
        "/api/v1/recommendations/SYN-REC-001/decision",
        json=decision,
        headers={"X-Tenant-ID": "TENANT-A"},
    )
    second = c.post(
        "/api/v1/recommendations/SYN-REC-001/decision",
        json=decision,
        headers={"X-Tenant-ID": "TENANT-A"},
    )
    assert first.status_code == 200 and second.json()["receipt_id"] == first.json()["receipt_id"]
    assert c.post("/api/v1/send").status_code in (404, 405)
    assert c.post("/api/v1/crm/write").status_code in (404, 405)
    assert all(not r["external_effect"] for r in store.receipts)


def test_network_is_never_used(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        socket,
        "create_connection",
        lambda *a, **k: (_ for _ in ()).throw(AssertionError("network")),
    )
    assert evaluate_fixture("FX-RP-23")["outcome"] == "route_absent"
