from __future__ import annotations
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Any, Literal
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from .dhan import calculate_economics
from .janus import calculate_attribution
from .kuber import ConsentState, Signal, recommend
from .storage import Store

ANALYSIS_ONLY_NO_OUTBOUND = True
FIXTURE_MODE_ONLY = True
CLOCK = "2026-07-12T12:00:00Z"
app = FastAPI(title="Revenue & Pipeline Field", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "http://127.0.0.1:5184",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Tenant-ID"],
)
store = Store()

accounts = [
    {
        "id": "SYN-OPP-001",
        "account_id": "SYN-ACC-001",
        "label": "Synthetic Atlas",
        "stage": "qualified",
        "forecast": "120000.00",
        "currency": "USD",
        "priority": 86.4,
        "consent": "subscribed",
        "freshness": "fresh",
        "confidence": 0.88,
        "owner": "OWN-A",
        "risk": "none",
    },
    {
        "id": "SYN-OPP-002",
        "account_id": "SYN-ACC-002",
        "label": "Synthetic Beacon",
        "stage": "discovery",
        "forecast": "80000.00",
        "currency": "USD",
        "priority": 78.2,
        "consent": "withdrawn",
        "freshness": "fresh",
        "confidence": 0.72,
        "owner": "OWN-B",
        "risk": "consent blocked",
    },
    {
        "id": "SYN-OPP-004",
        "account_id": "SYN-ACC-004",
        "label": "Synthetic Delta",
        "stage": "closed_won",
        "forecast": "12000.00",
        "currency": "USD",
        "priority": 65.0,
        "consent": "subscribed",
        "freshness": "fresh",
        "confidence": 0.81,
        "owner": "OWN-A",
        "risk": "none",
    },
    {
        "id": "SYN-OPP-005",
        "account_id": "SYN-ACC-005",
        "label": "Synthetic Ember",
        "stage": "evaluation",
        "forecast": "45000.00",
        "currency": "USD",
        "priority": 59.3,
        "consent": "unknown",
        "freshness": "stale",
        "confidence": 0.49,
        "owner": "OWN-C",
        "risk": "stage regression",
    },
    {
        "id": "SYN-OPP-006",
        "account_id": "SYN-ACC-006",
        "label": "Synthetic Flux",
        "stage": "closed_won",
        "forecast": "10000.00",
        "currency": "USD",
        "priority": 61.1,
        "consent": "subscribed",
        "freshness": "partial",
        "confidence": 0.68,
        "owner": "OWN-C",
        "risk": "mixed currency",
    },
]
recommendations = [
    {
        "id": "SYN-REC-001",
        "opportunity_id": "SYN-OPP-001",
        "account_id": "SYN-ACC-001",
        "action_type": "draft_follow_up",
        "score": 86.4,
        "band": "high",
        "state": "ready_for_review",
        "version": 1,
        "expires_at": "2026-07-19T12:00:00Z",
        "evidence": ["EV-FORM-001", "EV-CLICK-001"],
        "gates": ["consent_current", "identity_verified", "simulation_only"],
        "rationale": "Recent consented inbound form and clear click with strong fixture fit.",
        "alternative": "review_account",
    },
    {
        "id": "SYN-REC-002",
        "opportunity_id": "SYN-OPP-002",
        "account_id": "SYN-ACC-002",
        "action_type": "verify_consent",
        "score": 78.2,
        "band": "high",
        "state": "policy_blocked",
        "version": 1,
        "expires_at": "2026-07-19T12:00:00Z",
        "evidence": ["EV-FORM-002"],
        "gates": ["blocked_consent_withdrawn"],
        "rationale": "Strong evidence cannot override withdrawn consent.",
        "alternative": "no_action",
    },
]


def tenant(x_tenant_id: Annotated[str | None, Header(alias="X-Tenant-ID")] = None) -> str:
    if not x_tenant_id:
        raise HTTPException(
            400,
            detail={
                "error_code": "missing_tenant",
                "safe_message": "Trusted tenant context required.",
                "retryable": False,
                "blocked_by": ["tenant_context"],
                "receipt_id": "RCP-BLOCK-TENANT",
                "correlation_id": "COR-FIXTURE",
            },
        )
    return x_tenant_id


Tenant = Annotated[str, Depends(tenant)]


class Decision(BaseModel):
    expected_version: int
    decision: Literal["approved_for_simulation", "rejected", "needs_changes"]
    reason_code: Literal[
        "evidence_sufficient",
        "wrong_account",
        "wrong_stage",
        "weak_signal",
        "duplicate",
        "consent_problem",
        "timing",
        "better_alternative",
        "policy_block",
        "other_redacted",
    ]
    operator_id_token: str


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "fixture_mode_only": FIXTURE_MODE_ONLY,
        "analysis_only_no_outbound": ANALYSIS_ONLY_NO_OUTBOUND,
        "network": "disabled by architecture",
        "external_effect_count": 0,
        "clock": CLOCK,
    }


@app.get("/api/v1/overview")
def overview(t: Tenant) -> dict[str, Any]:
    if t != "TENANT-A":
        return {
            "tenant": t,
            "kpis": [],
            "stages": {},
            "pipeline_range": [],
            "net_cash": None,
            "roi_range": [],
            "receipts": [],
            "review_time": "not yet measured",
        }
    return {
        "tenant": t,
        "kpis": [
            {"label": "Ready recommendations", "numerator": 1, "denominator": 2},
            {"label": "Consent blocks", "numerator": 1, "denominator": 2},
            {"label": "Attribution coverage", "numerator": 1, "denominator": 2},
            {"label": "External effects", "numerator": 0, "denominator": len(store.receipts)},
        ],
        "stages": {"qualified": 1, "discovery": 1, "evaluation": 1, "closed_won": 2},
        "pipeline_range": ["12000.00", "56000.00", "120000.00"],
        "net_cash": "8700.00",
        "roi_range": ["-25%", "25%", "100%"],
        "receipts": store.receipts[-4:],
        "review_time": "not yet measured",
    }


@app.get("/api/v1/opportunities")
def opportunities(t: Tenant) -> list[dict[str, Any]]:
    return accounts if t == "TENANT-A" else []


@app.get("/api/v1/opportunities/{oid}")
def opportunity(oid: str, t: Tenant) -> dict[str, Any]:
    if t != "TENANT-A":
        raise HTTPException(404, "Not found")
    item = next((x for x in accounts if x["id"] == oid), None)
    if not item:
        raise HTTPException(404, "Not found")
    return {
        **item,
        "stage_history": [["qualified", "2026-06-01"], [item["stage"], "2026-07-10"]],
        "evidence": [
            {
                "id": "EV-FORM-001",
                "type": "form_submit",
                "reliability": 0.9,
                "observed_at": "2026-07-10T12:00:00Z",
                "freshness": 0.95,
                "bot": "clear",
                "source": "fixture://form/001",
            },
            {
                "id": "EV-CLICK-001",
                "type": "email_click",
                "reliability": 0.6,
                "observed_at": "2026-07-11T12:00:00Z",
                "freshness": 0.95,
                "bot": "clear",
                "source": "fixture://click/001",
            },
        ],
        "consent": {
            "email": {
                "purpose": "pipeline_review",
                "business_unit": "BU-FIXTURE",
                "state": item["consent"],
                "proof": "CONSENT-PROOF-001" if item["consent"] == "subscribed" else None,
            }
        },
        "revenue_ladder": {
            "forecast": item["forecast"],
            "booked": "12000.00" if item["stage"] == "closed_won" else None,
            "invoiced": "10000.00" if oid == "SYN-OPP-006" else None,
            "gross_cash": "10000.00" if oid == "SYN-OPP-006" else None,
            "net_cash": "8700.00" if oid == "SYN-OPP-006" else None,
            "recognized_revenue": None,
        },
        "recommendations": [x for x in recommendations if x["opportunity_id"] == oid],
    }


@app.get("/api/v1/recommendations")
def recs(t: Tenant) -> list[dict[str, Any]]:
    return recommendations if t == "TENANT-A" else []


@app.post("/api/v1/recommendation-runs")
def rec_run(t: Tenant) -> dict[str, Any]:
    if t != "TENANT-A":
        return {"status": "deterministic_replay", "recommendations": [], "external_effect": False}
    as_of = datetime(2026, 7, 12, 12, tzinfo=UTC)
    result = recommend(
        [
            Signal("EV-FORM-001", Decimal("0.90"), Decimal("1"), as_of - timedelta(days=2), 30),
            Signal("EV-CLICK-001", Decimal("0.60"), Decimal("1"), as_of - timedelta(days=1), 14),
        ],
        Decimal("0.90"),
        Decimal("0.79"),
        ConsentState.SUBSCRIBED,
        as_of,
    )
    store.append_receipt(
        {
            "receipt_id": "RCP-KUBER-REPLAY",
            "tenant_id": t,
            "operation": "recommendation_run",
            "input_ids": ["EV-FORM-001", "EV-CLICK-001"],
            "output_ids": ["SYN-REC-001"],
            "model_version": "kuber-1.0.0",
            "decision": str(result["state"]),
            "reason": "deterministic_fixture_replay",
        }
    )
    return {
        "status": "deterministic_replay",
        "recommendations": [{**recommendations[0], **result}],
        "external_effect": False,
    }


@app.post("/api/v1/recommendations/{rid}/decision")
def decide(rid: str, payload: Decision, t: Tenant) -> Any:
    if t != "TENANT-A" or rid not in {x["id"] for x in recommendations}:
        raise HTTPException(404, "Not found")
    status, result = store.decide(t, rid, payload.model_dump())
    if status != 200:
        raise HTTPException(status, result)
    return result


@app.post("/api/v1/attribution-runs")
def attr_run(t: Tenant) -> dict[str, Any]:
    if t != "TENANT-A":
        raise HTTPException(404, "Not found")
    run = {
        "id": f"JANUS-{store.run_count(t, 'attribution') + 1:03}",
        "status": "calculated",
        "outcome": "OUT-004",
        "as_of": CLOCK,
        **calculate_attribution(
            Decimal("12000"),
            [
                {"id": "A", "days_before": 60, "bot_state": "clear"},
                {"id": "B", "days_before": 30, "bot_state": "clear"},
                {"id": "C", "days_before": 0, "bot_state": "clear"},
            ],
        ),
        "confidence": 0.78,
        "range": ["1714.29", "4000.00", "12000.00"],
    }
    store.save_run(t, "attribution", run["id"], run)
    store.append_receipt(
        {
            "receipt_id": f"RCP-{run['id']}",
            "tenant_id": t,
            "operation": "attribution_run",
            "input_ids": ["OUT-004"],
            "output_ids": [run["id"]],
            "model_version": "janus-1.0.0",
            "decision": "calculated",
            "reason": "four_model_fixture",
        }
    )
    return run


@app.get("/api/v1/attribution-runs/{rid}")
def attr_get(rid: str, t: Tenant) -> dict[str, Any]:
    run = store.get_run(t, "attribution", rid)
    if run is None:
        raise HTTPException(404, "Not found")
    return {
        **run,
        "immutable": True,
        "delta": "Late touch D creates a new snapshot; prior credit retained.",
    }


@app.post("/api/v1/economics-runs")
def econ_run(t: Tenant) -> dict[str, Any]:
    if t != "TENANT-A":
        raise HTTPException(404, "Not found")
    result = calculate_economics(
        (Decimal("3000"), Decimal("5000"), Decimal("8000")),
        [
            Decimal("500"),
            Decimal("300"),
            Decimal("700"),
            Decimal("400"),
            Decimal("1200"),
            Decimal("500"),
            Decimal("250"),
            Decimal("150"),
        ],
        "USD",
        "USD",
        matured=30,
    )
    result.update(
        {
            "id": f"DHAN-{store.run_count(t, 'economics') + 1:03}",
            "value_rung": "net_cash",
            "gross_cash": "10000.00",
            "net_cash": "8700.00",
            "recognized_revenue": None,
            "cost_stack": {
                "model": "500.00",
                "compute": "300.00",
                "tool": "700.00",
                "data": "400.00",
                "human_review": "1200.00",
                "maintenance": "500.00",
                "failure": "250.00",
                "rollback": "150.00",
            },
            "external_effect": False,
        }
    )
    store.save_run(t, "economics", result["id"], result)
    store.append_receipt(
        {
            "receipt_id": f"RCP-{result['id']}",
            "tenant_id": t,
            "operation": "economics_run",
            "input_ids": ["JANUS-001"],
            "output_ids": [result["id"]],
            "model_version": "dhan-1.0.0",
            "decision": result["decision"],
            "reason": "net_cash_fixture",
        }
    )
    return result


@app.get("/api/v1/economics-runs/{rid}")
def econ_get(rid: str, t: Tenant) -> dict[str, Any]:
    run = store.get_run(t, "economics", rid)
    if run is None:
        raise HTTPException(404, "Not found")
    return run


@app.get("/api/v1/data-health")
def data_health(t: Tenant) -> dict[str, Any]:
    if t != "TENANT-A":
        return {
            "sources": [],
            "consent_coverage": {"numerator": 0, "denominator": 0},
            "identity_conflicts": 0,
            "duplicates": 0,
            "tombstones": 0,
            "retention": "repository fixture lifetime",
            "network_sources": 0,
        }
    return {
        "sources": [
            {
                "id": "FIXTURE-CRM",
                "state": "fresh",
                "schema": "1.0.0",
                "url": "fixture://crm/snapshot",
            },
            {
                "id": "FUTURE-SOURCE",
                "state": "partial_stale",
                "last_good": "2026-06-01T00:00:00Z",
                "url": "fixture://future/unavailable",
            },
        ],
        "consent_coverage": {"numerator": 3, "denominator": 5},
        "identity_conflicts": 1,
        "duplicates": 1,
        "tombstones": 1,
        "retention": "repository fixture lifetime",
        "network_sources": 0,
    }


@app.get("/api/v1/receipts")
def receipts(t: Tenant) -> list[dict[str, Any]]:
    return store.list_receipts(t)


@app.post("/api/v1/demo/reset")
def reset(t: Tenant) -> dict[str, Any]:
    store.reset(t)
    store.append_receipt(
        {
            "receipt_id": "RCP-RESET-BASELINE",
            "tenant_id": t,
            "operation": "fixture_reset",
            "decision": "reset",
            "reason": "operator_requested_deterministic_baseline",
        }
    )
    return {"status": "reset", "tenant": t, "fixture_count": 29, "external_effect": False}
