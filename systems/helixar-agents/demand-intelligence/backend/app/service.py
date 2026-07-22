"""Application orchestration; API routes call this layer rather than scoring inline."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from app.connectors.fixture import FixtureConnector
from app.contracts import (
    DecisionRequest,
    DecisionResponse,
    DemandBet,
    FeedbackEvent,
    FeedbackRequest,
    MetricEvent,
    PainCluster,
    RunRecord,
    Signal,
    SourceManifest,
)
from app.domain.engine import DemandEngine
from app.storage.sqlite import NotFoundError, SQLiteStore


class DemandService:
    def __init__(
        self,
        store: SQLiteStore,
        connector: FixtureConnector,
        engine: DemandEngine,
        clock: Callable[[], datetime],
    ) -> None:
        self.store = store
        self.connector = connector
        self.engine = engine
        self.clock = clock

    def run_all(self, idempotency_key: str) -> RunRecord:
        pack = self.engine.evaluate_pack(self.connector.load_pack())
        return self.store.append_run(pack, idempotency_key, self.clock())

    def signals(self) -> list[Signal]:
        _, pack = self.store.latest_pack()
        return [result.signal for result in pack.results]

    def signal(self, topic_id: str) -> Signal:
        for signal in self.signals():
            if signal.topic_id == topic_id:
                return signal
        raise NotFoundError("signal not found")

    def pain_clusters(self) -> list[PainCluster]:
        _, pack = self.store.latest_pack()
        return [result.pain_cluster for result in pack.results if result.pain_cluster is not None]

    def pain_cluster(self, cluster_id: str) -> PainCluster:
        for cluster in self.pain_clusters():
            if cluster.cluster_id == cluster_id:
                return cluster
        raise NotFoundError("pain cluster not found")

    def overlap(self) -> list[dict[str, object]]:
        _, pack = self.store.latest_pack()
        cells: list[dict[str, object]] = []
        for result in pack.results:
            if result.bet is None:
                continue
            cells.append(
                {
                    "fixture_id": result.fixture_id,
                    "topic_id": result.signal.topic_id,
                    "cluster_id": result.pain_cluster.cluster_id if result.pain_cluster else None,
                    "bet_id": result.bet.bet_id,
                    "compatible": result.bet.state == "candidate",
                    "independent_family_count": result.independent_family_count,
                    "evidence_confidence": result.bet.evidence_confidence,
                    "freshness": result.bet.freshness,
                    "reason_codes": result.reason_codes,
                }
            )
        return sorted(cells, key=lambda cell: str(cell["fixture_id"]))

    def bets(self) -> list[DemandBet]:
        _, pack = self.store.latest_pack()
        bets: list[DemandBet] = []
        for result in pack.results:
            if result.bet is not None:
                bets.append(result.bet)
        rank = {
            "candidate": 0,
            "hold": 1,
            "watch": 2,
            "quarantined": 3,
            "expired": 4,
            "rejected": 5,
        }
        return sorted(
            bets, key=lambda bet: (rank.get(str(bet.state), 9), -bet.bet_strength, bet.bet_id)
        )

    def bet(self, bet_id: str) -> DemandBet:
        return self.store.get_bet(bet_id)

    def decide(self, bet_id: str, request: DecisionRequest) -> DecisionResponse:
        run_id, _ = self.store.latest_pack()
        return self.store.append_decision(
            run_id,
            bet_id,
            str(request.decision),
            request.rationale,
            request.reviewer_ref,
            request.idempotency_key,
            self.clock(),
            request.requested_evidence,
        )

    def feedback(self, bet_id: str, request: FeedbackRequest) -> FeedbackEvent:
        run_id, _ = self.store.latest_pack()
        return self.store.append_feedback(
            run_id,
            bet_id,
            request.label,
            request.reviewer_ref,
            request.idempotency_key,
            self.clock(),
        )

    def metrics(self) -> list[MetricEvent]:
        return self.store.metrics()

    def sources(self) -> list[SourceManifest]:
        return self.store.manifests()

    @staticmethod
    def ensure_datetime(value: object) -> datetime:
        if not isinstance(value, datetime):
            raise TypeError("clock must return datetime")
        return value
