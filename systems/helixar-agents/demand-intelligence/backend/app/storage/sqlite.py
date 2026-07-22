"""SQLite append log and deterministic read projections."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from pathlib import Path
from threading import Lock
from typing import Literal, cast

from app.contracts import (
    ApprovalDecision,
    DecisionResponse,
    DemandBet,
    ExecutionReceipt,
    FeedbackEvent,
    MetricEvent,
    RunRecord,
    SourceManifest,
)
from app.domain.engine import PackResult, stable_hash
from app.provenance import source_manifests


class ConflictError(RuntimeError):
    pass


class NotFoundError(RuntimeError):
    pass


AUDIT_TABLES = (
    "ingest_run",
    "run_snapshot",
    "demand_bet",
    "decision_receipt",
    "execution_receipt",
    "feedback_event",
    "metric_event",
    "evidence_tombstone",
)


class SQLiteStore:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._write_lock = Lock()

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    def initialize(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        schema = """
        CREATE TABLE IF NOT EXISTS schema_migration (
            version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS source_manifest (
            source_id TEXT PRIMARY KEY, payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ingest_run (
            run_id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE NOT NULL,
            input_hash TEXT NOT NULL, output_hash TEXT NOT NULL, payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS run_snapshot (
            run_id TEXT PRIMARY KEY REFERENCES ingest_run(run_id), payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS demand_bet (
            run_id TEXT NOT NULL REFERENCES ingest_run(run_id), bet_id TEXT NOT NULL,
            entity_hash TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (run_id, bet_id)
        );
        CREATE TABLE IF NOT EXISTS decision_receipt (
            decision_id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE NOT NULL,
            input_hash TEXT NOT NULL, run_id TEXT NOT NULL,
            bet_id TEXT NOT NULL, payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS execution_receipt (
            receipt_id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE NOT NULL,
            run_id TEXT NOT NULL, payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS feedback_event (
            feedback_event_id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE NOT NULL,
            input_hash TEXT NOT NULL, run_id TEXT NOT NULL,
            bet_id TEXT NOT NULL, payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS metric_event (
            metric_event_id TEXT PRIMARY KEY, run_id TEXT NOT NULL, payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS evidence_tombstone (
            tombstone_id TEXT PRIMARY KEY, run_id TEXT NOT NULL, evidence_id TEXT NOT NULL,
            content_hash TEXT NOT NULL, receipt_id TEXT NOT NULL
        );
        """
        with self.connect() as connection:
            connection.executescript(schema)
            connection.execute(
                "INSERT OR IGNORE INTO schema_migration(version, applied_at) VALUES (?, ?)",
                (1, "2026-07-12T00:00:00+00:00"),
            )
            for manifest in source_manifests():
                connection.execute(
                    "INSERT OR IGNORE INTO source_manifest(source_id, payload) VALUES (?, ?)",
                    (manifest.source_id, manifest.model_dump_json()),
                )
            for table in AUDIT_TABLES:
                connection.executescript(
                    f"""
                    CREATE TRIGGER IF NOT EXISTS {table}_no_update
                    BEFORE UPDATE ON {table} BEGIN
                        SELECT RAISE(ABORT, 'append-only table: {table}');
                    END;
                    CREATE TRIGGER IF NOT EXISTS {table}_no_delete
                    BEFORE DELETE ON {table} BEGIN
                        SELECT RAISE(ABORT, 'append-only table: {table}');
                    END;
                    """
                )

    def append_run(self, pack: PackResult, idempotency_key: str, now: datetime) -> RunRecord:
        """Append one run atomically, including concurrent idempotent replays."""
        with self._write_lock:
            return self._append_run(pack, idempotency_key, now)

    def _append_run(self, pack: PackResult, idempotency_key: str, now: datetime) -> RunRecord:
        fixture_ids = [result.fixture_id for result in pack.results]
        input_hash = stable_hash(
            {"fixture_ids": fixture_ids, "contract_version": pack.contract_version}
        )
        existing = self._row(
            "SELECT input_hash, payload FROM ingest_run WHERE idempotency_key = ?",
            (idempotency_key,),
        )
        if existing is not None:
            if existing["input_hash"] != input_hash:
                raise ConflictError("idempotency key was already used with different input")
            return RunRecord.model_validate_json(existing["payload"])
        run_id = f"run:{stable_hash(['run', idempotency_key, input_hash])[:20]}"
        state: Literal["partial", "succeeded", "failed"] = (
            "partial"
            if any(result.run_state == "partial" for result in pack.results)
            else "succeeded"
        )
        run = RunRecord(
            run_id=run_id,
            idempotency_key=idempotency_key,
            fixture_pack="FX-ALL" if len(pack.results) == 18 else ",".join(fixture_ids),
            state=state,
            input_hash=input_hash,
            output_hash=pack.output_hash,
            result_count=len(pack.results),
            created_at=now,
        )
        receipt = ExecutionReceipt(
            receipt_id=f"receipt:{stable_hash(['run', run_id])[:20]}",
            run_id=run_id,
            action_type="fixture_replay",
            entity_type="run",
            entity_id=run_id,
            actor_type="system",
            actor_ref="fixture-engine",
            input_hash=input_hash,
            output_hash=pack.output_hash,
            idempotency_key=f"run-receipt:{idempotency_key}",
            started_at=now,
            finished_at=now,
            status="succeeded",
        )
        coverage_num = sum(result.coverage_state == "complete" for result in pack.results)
        metric = MetricEvent(
            metric_event_id=f"metric:{stable_hash(['coverage', run_id])[:20]}",
            run_id=run_id,
            metric_name="source_coverage",
            numerator=float(coverage_num),
            denominator=float(len(pack.results)),
            value=coverage_num / len(pack.results) if pack.results else 0,
            unit="ratio",
            window="run",
            scope="fixture-pack",
            measured_at=now,
        )
        with self.connect() as connection:
            connection.execute(
                "INSERT INTO ingest_run VALUES (?, ?, ?, ?, ?)",
                (run_id, idempotency_key, input_hash, pack.output_hash, run.model_dump_json()),
            )
            connection.execute(
                "INSERT INTO run_snapshot VALUES (?, ?)", (run_id, pack.model_dump_json())
            )
            for result in pack.results:
                if result.bet is not None:
                    connection.execute(
                        "INSERT INTO demand_bet VALUES (?, ?, ?, ?)",
                        (
                            run_id,
                            result.bet.bet_id,
                            result.bet.entity_hash,
                            result.bet.model_dump_json(),
                        ),
                    )
                if result.tombstone_receipt_id:
                    for evidence in result.all_evidence:
                        if evidence.deletion_status == "tombstoned":
                            connection.execute(
                                "INSERT INTO evidence_tombstone VALUES (?, ?, ?, ?, ?)",
                                (
                                    f"tombstone:{run_id}:{evidence.evidence_id}",
                                    run_id,
                                    evidence.evidence_id,
                                    evidence.content_hash,
                                    result.tombstone_receipt_id,
                                ),
                            )
            connection.execute(
                "INSERT INTO execution_receipt VALUES (?, ?, ?, ?)",
                (receipt.receipt_id, receipt.idempotency_key, run_id, receipt.model_dump_json()),
            )
            connection.execute(
                "INSERT INTO metric_event VALUES (?, ?, ?)",
                (metric.metric_event_id, run_id, metric.model_dump_json()),
            )
        return run

    def append_decision(
        self,
        run_id: str,
        bet_id: str,
        decision: str,
        rationale: str,
        reviewer_ref: str,
        idempotency_key: str,
        now: datetime,
        requested_evidence: str | None = None,
    ) -> DecisionResponse:
        payload_input = {
            "run_id": run_id,
            "bet_id": bet_id,
            "decision": decision,
            "rationale": rationale,
            "reviewer_ref": reviewer_ref,
            "requested_evidence": requested_evidence,
        }
        input_hash = stable_hash(payload_input)
        existing = self._row(
            "SELECT input_hash, payload FROM decision_receipt WHERE idempotency_key = ?",
            (idempotency_key,),
        )
        if existing is not None:
            if existing["input_hash"] != input_hash:
                raise ConflictError(
                    "idempotency key was already used with different decision input"
                )
            original = ApprovalDecision.model_validate_json(existing["payload"])
            receipt_row = self._row(
                "SELECT payload FROM execution_receipt WHERE idempotency_key = ?",
                (f"decision-receipt:{idempotency_key}",),
            )
            assert receipt_row is not None
            return DecisionResponse(
                decision=original,
                receipt=ExecutionReceipt.model_validate_json(receipt_row["payload"]),
            )
        bet = self.get_bet(bet_id, run_id=run_id)
        states = {"approve": "approved", "reject": "rejected", "hold": "held"}
        if decision not in states:
            raise ValueError("unknown decision")
        if decision == "hold" and not requested_evidence:
            raise ValueError("hold requires requested evidence")
        decision_id = f"decision:{stable_hash(['decision', idempotency_key, input_hash])[:20]}"
        approval = ApprovalDecision(
            decision_id=decision_id,
            bet_id=bet_id,
            decision=decision,  # type: ignore[arg-type]
            rationale=rationale,
            requested_evidence=requested_evidence,
            reviewer_ref=reviewer_ref,
            idempotency_key=idempotency_key,
            created_at=now,
            prior_state=bet.state,
            new_state=states[decision],  # type: ignore[arg-type]
        )
        output_hash = stable_hash(approval.model_dump(mode="json"))
        receipt = ExecutionReceipt(
            receipt_id=f"receipt:{stable_hash(['decision', decision_id])[:20]}",
            run_id=run_id,
            action_type=f"human_{decision}",
            entity_type="demand_bet",
            entity_id=bet_id,
            actor_type="human",
            actor_ref=reviewer_ref,
            input_hash=input_hash,
            output_hash=output_hash,
            idempotency_key=f"decision-receipt:{idempotency_key}",
            started_at=now,
            finished_at=now,
            status="succeeded",
        )
        with self.connect() as connection:
            connection.execute(
                "INSERT INTO decision_receipt VALUES (?, ?, ?, ?, ?, ?)",
                (
                    decision_id,
                    idempotency_key,
                    input_hash,
                    run_id,
                    bet_id,
                    approval.model_dump_json(),
                ),
            )
            connection.execute(
                "INSERT INTO execution_receipt VALUES (?, ?, ?, ?)",
                (receipt.receipt_id, receipt.idempotency_key, run_id, receipt.model_dump_json()),
            )
        return DecisionResponse(decision=approval, receipt=receipt)

    def append_feedback(
        self,
        run_id: str,
        bet_id: str,
        label: str,
        reviewer_ref: str,
        idempotency_key: str,
        now: datetime,
    ) -> FeedbackEvent:
        self.get_bet(bet_id, run_id=run_id)
        input_hash = stable_hash([run_id, bet_id, label, reviewer_ref])
        existing = self._row(
            "SELECT input_hash, payload FROM feedback_event WHERE idempotency_key = ?",
            (idempotency_key,),
        )
        if existing is not None:
            if existing["input_hash"] != input_hash:
                raise ConflictError(
                    "idempotency key was already used with different feedback input"
                )
            return FeedbackEvent.model_validate_json(existing["payload"])
        feedback_hash = stable_hash(["feedback", idempotency_key, input_hash])[:20]
        feedback = FeedbackEvent(
            feedback_event_id=f"feedback:{feedback_hash}",
            run_id=run_id,
            bet_id=bet_id,
            label=label,  # type: ignore[arg-type]
            reviewer_ref=reviewer_ref,
            idempotency_key=idempotency_key,
            created_at=now,
        )
        with self.connect() as connection:
            connection.execute(
                "INSERT INTO feedback_event VALUES (?, ?, ?, ?, ?, ?)",
                (
                    feedback.feedback_event_id,
                    idempotency_key,
                    input_hash,
                    run_id,
                    bet_id,
                    feedback.model_dump_json(),
                ),
            )
        return feedback

    def latest_pack(self) -> tuple[str, PackResult]:
        row = self._row(
            "SELECT s.run_id, s.payload FROM run_snapshot s "
            "JOIN ingest_run r ON r.run_id=s.run_id ORDER BY r.rowid DESC LIMIT 1"
        )
        if row is None:
            raise NotFoundError("no fixture run exists")
        return cast(str, row["run_id"]), PackResult.model_validate_json(row["payload"])

    def get_run(self, run_id: str) -> RunRecord:
        row = self._row("SELECT payload FROM ingest_run WHERE run_id = ?", (run_id,))
        if row is None:
            raise NotFoundError("run not found")
        return RunRecord.model_validate_json(row["payload"])

    def get_bet(self, bet_id: str, *, run_id: str | None = None) -> DemandBet:
        if run_id is None:
            row = self._row(
                "SELECT payload FROM demand_bet WHERE bet_id = ? ORDER BY rowid DESC LIMIT 1",
                (bet_id,),
            )
        else:
            row = self._row(
                "SELECT payload FROM demand_bet WHERE bet_id = ? AND run_id = ?", (bet_id, run_id)
            )
        if row is None:
            raise NotFoundError("bet not found")
        return DemandBet.model_validate_json(row["payload"])

    def receipts(self) -> list[ExecutionReceipt]:
        rows = self._rows("SELECT payload FROM execution_receipt ORDER BY rowid")
        return [ExecutionReceipt.model_validate_json(row["payload"]) for row in rows]

    def metrics(self) -> list[MetricEvent]:
        rows = self._rows("SELECT payload FROM metric_event ORDER BY rowid")
        return [MetricEvent.model_validate_json(row["payload"]) for row in rows]

    def manifests(self) -> list[SourceManifest]:
        rows = self._rows("SELECT payload FROM source_manifest ORDER BY source_id")
        return [SourceManifest.model_validate_json(row["payload"]) for row in rows]

    def count(self, table: str) -> int:
        allowed = {*AUDIT_TABLES, "source_manifest", "schema_migration"}
        if table not in allowed:
            raise ValueError("unsupported table")
        row = self._row(f"SELECT COUNT(*) AS count FROM {table}")
        assert row is not None
        return cast(int, row["count"])

    def _row(self, query: str, parameters: tuple[object, ...] = ()) -> sqlite3.Row | None:
        with self.connect() as connection:
            return connection.execute(query, parameters).fetchone()

    def _rows(self, query: str, parameters: tuple[object, ...] = ()) -> list[sqlite3.Row]:
        with self.connect() as connection:
            return connection.execute(query, parameters).fetchall()
