"""FastAPI application factory for the fixture-only /api/v1 surface."""

from __future__ import annotations

import os
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.connectors.fixture import FixtureConnector
from app.contracts import (
    CONTRACT_VERSION,
    SCORE_VERSION,
    DecisionRequest,
    DecisionResponse,
    DemandBet,
    ErrorEnvelope,
    ExecutionReceipt,
    FeedbackEvent,
    FeedbackRequest,
    MetricEvent,
    PainCluster,
    RunRecord,
    RunRequest,
    Signal,
    SourceManifest,
)
from app.domain.engine import DemandEngine
from app.service import DemandService
from app.storage.sqlite import ConflictError, NotFoundError, SQLiteStore

Clock = Callable[[], datetime]


def _error(error_code: str, message: str, status_code: int, **details: object) -> JSONResponse:
    envelope = ErrorEnvelope(
        error_code=error_code,
        message=message,
        retryable=False,
        details=details,
    )
    return JSONResponse(status_code=status_code, content=envelope.model_dump(mode="json"))


def create_app(*, db_path: Path | None = None, clock: Clock | None = None) -> FastAPI:
    if os.environ.get("FIXTURE_MODE_ONLY") != "1":
        raise RuntimeError("FIXTURE_MODE_ONLY=1 is mandatory; refusing to start")
    path = db_path or Path(__file__).resolve().parents[1] / "data" / "demand-intelligence.sqlite3"
    store = SQLiteStore(path)
    store.initialize()
    service = DemandService(
        store,
        FixtureConnector(),
        DemandEngine(),
        clock or (lambda: datetime.now(UTC)),
    )
    application = FastAPI(
        title="Helixar Demand Intelligence Fixture API",
        version="1.0.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )
    application.state.service = service
    application.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:3000", "http://localhost:5173"],
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Idempotency-Key"],
    )

    @application.exception_handler(RequestValidationError)
    async def validation_handler(_request: Request, error: RequestValidationError) -> JSONResponse:
        safe_fields = [
            {"field": ".".join(str(part) for part in item["loc"]), "type": item["type"]}
            for item in error.errors()
        ]
        return _error("VALIDATION_ERROR", "Request validation failed", 422, fields=safe_fields)

    @application.exception_handler(NotFoundError)
    async def not_found_handler(_request: Request, _error_value: NotFoundError) -> JSONResponse:
        return _error("NOT_FOUND", "Resource not found", 404)

    @application.exception_handler(ConflictError)
    async def conflict_handler(_request: Request, _error_value: ConflictError) -> JSONResponse:
        return _error("IDEMPOTENCY_CONFLICT", "Idempotency key conflicts with prior input", 409)

    @application.exception_handler(ValueError)
    async def value_handler(_request: Request, _error_value: ValueError) -> JSONResponse:
        return _error("VALIDATION_ERROR", "Request could not be accepted", 422)

    @application.get("/api/v1/health")
    def health() -> dict[str, object]:
        return {
            "status": "ready",
            "contract_version": CONTRACT_VERSION,
            "score_version": SCORE_VERSION,
            "database": "ready",
            "fixture_count": 18,
            "fixture_mode_only": True,
            "external_network_enabled": False,
            "external_writes_enabled": False,
        }

    @application.post("/api/v1/runs", response_model=RunRecord, status_code=status.HTTP_201_CREATED)
    def create_run(request: RunRequest) -> RunRecord:
        return service.run_all(request.idempotency_key)

    @application.get("/api/v1/runs/{run_id}", response_model=RunRecord)
    def get_run(run_id: str) -> RunRecord:
        return store.get_run(run_id)

    @application.get("/api/v1/signals", response_model=list[Signal])
    def list_signals() -> list[Signal]:
        return service.signals()

    @application.get("/api/v1/signals/{topic_id}", response_model=Signal)
    def get_signal(topic_id: str) -> Signal:
        return service.signal(topic_id)

    @application.get("/api/v1/pain-clusters", response_model=list[PainCluster])
    def list_pain_clusters() -> list[PainCluster]:
        return service.pain_clusters()

    @application.get("/api/v1/pain-clusters/{cluster_id}", response_model=PainCluster)
    def get_pain_cluster(cluster_id: str) -> PainCluster:
        return service.pain_cluster(cluster_id)

    @application.get("/api/v1/overlap", response_model=list[dict[str, object]])
    def overlap() -> list[dict[str, object]]:
        return service.overlap()

    @application.get("/api/v1/bets", response_model=list[DemandBet])
    def list_bets() -> list[DemandBet]:
        return service.bets()

    @application.get("/api/v1/bets/{bet_id}", response_model=DemandBet)
    def get_bet(bet_id: str) -> DemandBet:
        return service.bet(bet_id)

    @application.post(
        "/api/v1/bets/{bet_id}/decisions",
        response_model=DecisionResponse,
        status_code=status.HTTP_201_CREATED,
    )
    def decide(bet_id: str, request: DecisionRequest) -> DecisionResponse:
        return service.decide(bet_id, request)

    @application.post(
        "/api/v1/bets/{bet_id}/feedback",
        response_model=FeedbackEvent,
        status_code=status.HTTP_201_CREATED,
    )
    def feedback(bet_id: str, request: FeedbackRequest) -> FeedbackEvent:
        return service.feedback(bet_id, request)

    @application.get("/api/v1/receipts", response_model=list[ExecutionReceipt])
    def receipts() -> list[ExecutionReceipt]:
        return store.receipts()

    @application.get("/api/v1/metrics", response_model=list[MetricEvent])
    def metrics() -> list[MetricEvent]:
        return service.metrics()

    @application.get("/api/v1/sources", response_model=list[SourceManifest])
    def sources() -> list[SourceManifest]:
        return service.sources()

    return application
