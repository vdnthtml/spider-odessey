from __future__ import annotations

import os
import tempfile
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

from .contracts import SCHEMA_VERSION
from .domain import load_fixture_pack
from .safety import guard_status, install_network_guard
from .storage import Store


class RunRequest(BaseModel):
    fixture_id: str


class ProposalRequest(BaseModel):
    opportunity_id: str


class DecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    approver: str = Field(min_length=2)
    decision: Literal["approve", "reject", "hold"]
    reason: str = ""
    proposal_hash: str
    preview_hash: str
    target_snapshot_hash: str


class RevocationRequest(BaseModel):
    actor: str = Field(min_length=2)
    reason: str = Field(min_length=2)


def envelope(
    data: Any, *, errors: list[dict[str, Any]] | None = None, freshness: str = "fixture"
) -> dict[str, Any]:
    return {
        "schema_version": SCHEMA_VERSION,
        "request_id": str(uuid.uuid4()),
        "generated_at": datetime.now(UTC).isoformat(),
        "mode": "fixture",
        "data_freshness": freshness,
        "errors": errors or [],
        "data": data,
    }


def create_app(db_path: str | Path | None = None) -> FastAPI:
    if os.getenv("FIXTURE_MODE_ONLY") != "1":
        raise RuntimeError("FIXTURE_MODE_ONLY=1 is required; refusing to start")
    install_network_guard()
    app = FastAPI(title="Organic Authority Fixture API", version=SCHEMA_VERSION)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost", "http://localhost:3000", "http://127.0.0.1:3000"],
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )
    path = db_path or Path(tempfile.gettempdir()) / "organic-authority-fixture.sqlite"
    store = Store(path)
    app.state.store = store

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(
            envelope(
                None, errors=[{"code": f"HTTP_{exc.status_code}", "message": str(exc.detail)}]
            ),
            status_code=exc.status_code,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            envelope(None, errors=[{"code": "VALIDATION_ERROR", "message": str(exc)}]),
            status_code=422,
        )

    @app.get("/api/v1/health")
    def health() -> dict[str, Any]:
        return envelope(
            {
                "fixture_mode": True,
                "schema_version": SCHEMA_VERSION,
                "network_guard": guard_status(),
                "database": "ok",
                "external_execution_available": False,
            }
        )

    @app.get("/api/v1/sites")
    def sites() -> dict[str, Any]:
        return envelope(
            [
                {
                    "id": "site-example",
                    "canonical_origin": "https://example.com/",
                    "ownership": "verified_fixture",
                    "fixture_banner": "Synthetic fixture data — no live connections",
                }
            ]
        )

    @app.post("/api/v1/runs")
    def run(body: RunRequest) -> dict[str, Any]:
        if body.fixture_id not in {scenario.id for scenario in load_fixture_pack()}:
            raise HTTPException(422, "unknown fixture_id")
        return envelope(store.run_fixture(body.fixture_id))

    @app.get("/api/v1/runs")
    def list_runs() -> dict[str, Any]:
        return envelope(store.all("runs"))

    @app.get("/api/v1/runs/{run_id}")
    def get_run(run_id: str) -> dict[str, Any]:
        item = store.get("runs", run_id)
        if not item:
            raise HTTPException(404, "run not found")
        return envelope(item)

    @app.get("/api/v1/opportunities")
    def opportunities(
        diagnosis: str | None = None,
        freshness: Literal["fresh", "stale"] | None = None,
        risk: str | None = None,
        status: str | None = None,
    ) -> dict[str, Any]:
        items = store.all("opportunities")
        if diagnosis:
            items = [item for item in items if item["diagnosis_type"] == diagnosis]
        if freshness:
            items = [item for item in items if item["freshness"] == freshness]
        if risk:
            items = [item for item in items if item["risk_hint"] == risk]
        if status:
            items = [item for item in items if item["status"] == status]
        return envelope(sorted(items, key=lambda item: (-item["score"], item["id"])))

    @app.get("/api/v1/opportunities/{opportunity_id}")
    def opportunity(opportunity_id: str) -> dict[str, Any]:
        item = store.get("opportunities", opportunity_id)
        if not item:
            raise HTTPException(404, "opportunity not found")
        return envelope(item)

    @app.get("/api/v1/pages/{page_id}")
    def page(page_id: str) -> dict[str, Any]:
        item = store.get("pages", page_id)
        if not item:
            raise HTTPException(404, "page not found")
        return envelope(item)

    @app.get("/api/v1/graph")
    def graph() -> dict[str, Any]:
        observed: dict[tuple[str, str, str], dict[str, str]] = {}
        for page_item in store.all("pages"):
            for triple in page_item.get("entities", []):
                source = str(triple["subject"])
                target = str(triple["object"])
                relation = str(triple["relation"])
                observed[(source, relation, target)] = {
                    "source": source,
                    "target": target,
                    "relation": relation,
                }
        edges = [observed[key] for key in sorted(observed)]
        entity_ids = sorted({edge["source"] for edge in edges} | {edge["target"] for edge in edges})
        page_nodes = [{"id": page_item["id"], "kind": "page"} for page_item in store.all("pages")]
        nodes = page_nodes + [{"id": entity_id, "kind": "entity"} for entity_id in entity_ids]
        return envelope({"nodes": nodes, "edges": edges, "table": edges})

    @app.post("/api/v1/proposals")
    def proposal(body: ProposalRequest) -> dict[str, Any]:
        opportunity_item = store.get("opportunities", body.opportunity_id)
        if not opportunity_item:
            raise HTTPException(404, "opportunity not found")
        if (
            opportunity_item["status"] != "awaiting_approval"
            or opportunity_item["freshness"] != "fresh"
        ):
            raise HTTPException(409, "opportunity blocked, stale, diagnostic-only, or ineligible")
        candidates = [
            item
            for item in store.all("proposals")
            if item["opportunity_id"] == body.opportunity_id and item["approval_eligible"]
        ]
        if not candidates:
            raise HTTPException(409, "no supported preview")
        return envelope(candidates[0])

    @app.get("/api/v1/proposals/{proposal_id}/diff")
    def diff(proposal_id: str) -> dict[str, Any]:
        item = store.get("proposals", proposal_id)
        if not item:
            raise HTTPException(404, "proposal not found")
        changed_fields = {
            key: {"before": item["before"].get(key), "after": item["after"].get(key)}
            for key in sorted(set(item["before"]) | set(item["after"]))
            if item["before"].get(key) != item["after"].get(key)
        }
        data = {
            key: item[key]
            for key in (
                "id",
                "before",
                "after",
                "diff_hash",
                "proposal_hash",
                "target_snapshot_hash",
            )
        }
        data["changed_fields"] = changed_fields
        return envelope(data)

    @app.post("/api/v1/proposals/{proposal_id}/decisions")
    def decision(proposal_id: str, body: DecisionRequest) -> dict[str, Any]:
        item = store.get("proposals", proposal_id)
        if not item:
            raise HTTPException(404, "proposal not found")
        opportunity_item = store.get("opportunities", item["opportunity_id"])
        if (
            not item["approval_eligible"]
            or not opportunity_item
            or opportunity_item["status"] != "awaiting_approval"
            or opportunity_item["freshness"] != "fresh"
        ):
            raise HTTPException(409, "proposal is diagnostic-only, stale, or blocked")
        proposal_expiry = datetime.fromisoformat(item["expires_at"].replace("Z", "+00:00"))
        if proposal_expiry <= datetime.now(UTC):
            raise HTTPException(409, "proposal expired")
        expected = (item["proposal_hash"], item["diff_hash"], item["target_snapshot_hash"])
        supplied = (body.proposal_hash, body.preview_hash, body.target_snapshot_hash)
        if supplied != expected:
            raise HTTPException(409, "proposal, preview, or target hash mismatch")
        try:
            decision_item, receipt = store.decide(item, body.approver, body.decision, body.reason)
        except ValueError as exc:
            raise HTTPException(409, str(exc)) from exc
        return envelope(
            {"decision": decision_item, "receipt": receipt, "external_execution_available": False}
        )

    @app.post("/api/v1/decisions/{decision_id}/revocations")
    def revoke_decision(decision_id: str, body: RevocationRequest) -> dict[str, Any]:
        try:
            event = store.revoke_decision(decision_id, body.actor, body.reason)
        except KeyError as exc:
            raise HTTPException(404, "decision not found") from exc
        return envelope(event)

    @app.get("/api/v1/decisions")
    def decisions() -> dict[str, Any]:
        return envelope(store.all("decisions"))

    @app.get("/api/v1/receipts/{receipt_id}/validation")
    def validate_receipt(receipt_id: str) -> dict[str, Any]:
        try:
            return envelope({"valid": True, "receipt": store.validate_receipt(receipt_id)})
        except KeyError as exc:
            raise HTTPException(404, "receipt not found") from exc
        except ValueError as exc:
            raise HTTPException(409, str(exc)) from exc

    @app.get("/api/v1/receipts")
    def receipts() -> dict[str, Any]:
        return envelope(store.all("receipts"))

    @app.get("/api/v1/metrics")
    def metrics() -> dict[str, Any]:
        return envelope(
            store.all("metrics")
            or [
                {
                    "metric_name": "organic_authority.fixture.measurement_pending",
                    "window": "28d",
                    "data_quality_caveat": "Fixture-only; no causal claim",
                }
            ]
        )

    @app.get("/api/v1/connectors")
    def connectors() -> dict[str, Any]:
        return envelope(
            [
                {
                    "connector_name": name,
                    "mock_only": True,
                    "status": "blocked",
                    "blocked_reason": "Live connectors prohibited",
                    "last_fixture_success": "2026-01-01T00:00:00Z",
                    "last_fixture_error": None,
                    "freshness": "frozen_fixture",
                    "required_gate": (
                        "Migration inventory, shadow proof, security review, named approval"
                    ),
                }
                for name in (
                    "search-fixture",
                    "content-fixture",
                    "citation-fixture",
                    "performance-fixture",
                )
            ]
        )

    @app.post("/api/v1/demo/reset")
    def reset() -> dict[str, Any]:
        store.reset()
        return envelope(
            {
                "reset": True,
                "deterministic": True,
                "seeded_fixtures": len(load_fixture_pack()),
                "audit_preserved": True,
            }
        )

    return app


def app_from_environment() -> FastAPI:
    return create_app(os.getenv("OA_DB_PATH"))
