from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from .models import canonical_json, digest


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class AuthorityLedger:
    """Helixar-owned authority and learning ledger.

    LangGraph checkpoints execution continuity. This ledger remains canonical for
    run identity, approvals, node receipts, and reversible learning updates.
    """

    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(self.path)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA foreign_keys=ON")
        self._setup()

    def _setup(self) -> None:
        self.conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS runs (
                run_id TEXT PRIMARY KEY,
                thread_id TEXT NOT NULL UNIQUE,
                system TEXT NOT NULL,
                workflow TEXT NOT NULL,
                graph_version TEXT NOT NULL,
                input_hash TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS events (
                event_id TEXT PRIMARY KEY,
                event_key TEXT NOT NULL UNIQUE,
                run_id TEXT NOT NULL REFERENCES runs(run_id),
                sequence INTEGER NOT NULL,
                node TEXT NOT NULL,
                event_type TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                payload_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(run_id, sequence)
            );

            CREATE TABLE IF NOT EXISTS approvals (
                approval_id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL UNIQUE REFERENCES runs(run_id),
                proposal_hash TEXT NOT NULL,
                approved INTEGER NOT NULL,
                approver TEXT NOT NULL,
                policy_version TEXT NOT NULL,
                decision_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lessons (
                lesson_id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL REFERENCES runs(run_id),
                scope TEXT NOT NULL,
                system TEXT NOT NULL,
                dimension TEXT NOT NULL,
                hypothesis TEXT NOT NULL,
                delta REAL NOT NULL,
                confidence TEXT NOT NULL,
                status TEXT NOT NULL,
                evidence_json TEXT NOT NULL,
                supersedes_lesson_id TEXT,
                created_at TEXT NOT NULL,
                UNIQUE(run_id, dimension)
            );

            CREATE INDEX IF NOT EXISTS idx_events_run ON events(run_id, sequence);
            CREATE INDEX IF NOT EXISTS idx_lessons_scope ON lessons(system, status, dimension);
            """
        )
        self.conn.commit()

    def close(self) -> None:
        self.conn.close()

    def begin_run(
        self,
        *,
        run_id: str,
        thread_id: str,
        system: str,
        workflow: str,
        graph_version: str,
        input_payload: dict[str, Any],
    ) -> None:
        input_hash = digest(input_payload)
        existing = self.conn.execute(
            "SELECT input_hash, system, workflow, graph_version FROM runs WHERE run_id = ?",
            (run_id,),
        ).fetchone()
        if existing:
            expected = (input_hash, system, workflow, graph_version)
            actual = tuple(existing)
            if actual != expected:
                raise ValueError("run_id already exists with different immutable inputs")
            return
        timestamp = now_iso()
        self.conn.execute(
            """
            INSERT INTO runs (
                run_id, thread_id, system, workflow, graph_version,
                input_hash, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'running', ?, ?)
            """,
            (
                run_id,
                thread_id,
                system,
                workflow,
                graph_version,
                input_hash,
                timestamp,
                timestamp,
            ),
        )
        self.conn.commit()

    def record_event(
        self,
        run_id: str,
        node: str,
        event_type: str,
        payload: dict[str, Any],
        *,
        event_key: str | None = None,
    ) -> dict[str, Any]:
        payload_json = canonical_json(payload)
        payload_hash = digest(payload)
        stable_key = event_key or digest(
            {"run_id": run_id, "node": node, "event_type": event_type, "payload": payload}
        )
        existing = self.conn.execute(
            "SELECT * FROM events WHERE event_key = ?", (stable_key,)
        ).fetchone()
        if existing:
            return dict(existing)
        self.conn.execute("BEGIN IMMEDIATE")
        try:
            row = self.conn.execute(
                "SELECT COALESCE(MAX(sequence), 0) + 1 FROM events WHERE run_id = ?",
                (run_id,),
            ).fetchone()
            sequence = int(row[0])
            event_id = f"evt_{uuid4().hex}"
            timestamp = now_iso()
            self.conn.execute(
                """
                INSERT INTO events (
                    event_id, event_key, run_id, sequence, node, event_type,
                    payload_json, payload_hash, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    event_id,
                    stable_key,
                    run_id,
                    sequence,
                    node,
                    event_type,
                    payload_json,
                    payload_hash,
                    timestamp,
                ),
            )
            self.conn.execute(
                "UPDATE runs SET updated_at = ? WHERE run_id = ?", (timestamp, run_id)
            )
            self.conn.commit()
        except Exception:
            self.conn.rollback()
            raise
        return {
            "event_id": event_id,
            "event_key": stable_key,
            "run_id": run_id,
            "sequence": sequence,
            "node": node,
            "event_type": event_type,
            "payload_json": payload_json,
            "payload_hash": payload_hash,
            "created_at": timestamp,
        }

    def record_approval(
        self,
        *,
        run_id: str,
        proposal_hash: str,
        decision: dict[str, Any],
    ) -> dict[str, Any]:
        existing = self.conn.execute(
            "SELECT * FROM approvals WHERE run_id = ?", (run_id,)
        ).fetchone()
        normalized = {
            "approved": bool(decision.get("approved")),
            "approver": str(decision.get("approver", "unknown")),
            "policy_version": str(decision.get("policy_version", "manual-v1")),
        }
        if existing:
            row = dict(existing)
            if (
                row["proposal_hash"] != proposal_hash
                or bool(row["approved"]) != normalized["approved"]
            ):
                raise ValueError("Approval is immutable and bound to the exact proposal hash")
            return row
        approval_id = f"apr_{uuid4().hex}"
        timestamp = now_iso()
        self.conn.execute(
            """
            INSERT INTO approvals (
                approval_id, run_id, proposal_hash, approved, approver,
                policy_version, decision_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                approval_id,
                run_id,
                proposal_hash,
                int(normalized["approved"]),
                normalized["approver"],
                normalized["policy_version"],
                canonical_json(decision),
                timestamp,
            ),
        )
        self.conn.commit()
        return {
            "approval_id": approval_id,
            "run_id": run_id,
            "proposal_hash": proposal_hash,
            **normalized,
            "created_at": timestamp,
        }

    def record_lesson(self, run_id: str, lesson: dict[str, Any]) -> dict[str, Any]:
        dimension = str(lesson["dimension"])
        existing = self.conn.execute(
            "SELECT * FROM lessons WHERE run_id = ? AND dimension = ?",
            (run_id, dimension),
        ).fetchone()
        if existing:
            return dict(existing)
        lesson_id = f"lsn_{uuid4().hex}"
        timestamp = now_iso()
        record = {
            "lesson_id": lesson_id,
            "run_id": run_id,
            "scope": str(lesson.get("scope", "system")),
            "system": str(lesson["system"]),
            "dimension": dimension,
            "hypothesis": str(lesson["hypothesis"]),
            "delta": float(lesson["delta"]),
            "confidence": str(lesson["confidence"]),
            "status": str(lesson.get("status", "proposed")),
            "evidence_json": canonical_json(lesson.get("evidence_ids", [])),
            "supersedes_lesson_id": lesson.get("supersedes_lesson_id"),
            "created_at": timestamp,
        }
        self.conn.execute(
            """
            INSERT INTO lessons (
                lesson_id, run_id, scope, system, dimension, hypothesis,
                delta, confidence, status, evidence_json,
                supersedes_lesson_id, created_at
            ) VALUES (
                :lesson_id, :run_id, :scope, :system, :dimension, :hypothesis,
                :delta, :confidence, :status, :evidence_json,
                :supersedes_lesson_id, :created_at
            )
            """,
            record,
        )
        self.conn.commit()
        return record

    def active_lessons(self, system: str) -> list[dict[str, Any]]:
        rows = self.conn.execute(
            """
            SELECT * FROM lessons
            WHERE status = 'applied' AND (system = ? OR scope = 'global')
            ORDER BY created_at, lesson_id
            """,
            (system,),
        ).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["evidence_ids"] = json.loads(item.pop("evidence_json"))
            result.append(item)
        return result

    def complete_run(self, run_id: str, status: str) -> None:
        self.conn.execute(
            "UPDATE runs SET status = ?, updated_at = ? WHERE run_id = ?",
            (status, now_iso(), run_id),
        )
        self.conn.commit()

    def events(self, run_id: str) -> list[dict[str, Any]]:
        rows = self.conn.execute(
            "SELECT * FROM events WHERE run_id = ? ORDER BY sequence", (run_id,)
        ).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["payload"] = json.loads(item.pop("payload_json"))
            result.append(item)
        return result

    def lessons(self, system: str | None = None) -> list[dict[str, Any]]:
        query = "SELECT * FROM lessons"
        params: tuple[Any, ...] = ()
        if system:
            query += " WHERE system = ? OR scope = 'global'"
            params = (system,)
        query += " ORDER BY created_at, lesson_id"
        rows = self.conn.execute(query, params).fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["evidence_ids"] = json.loads(item.pop("evidence_json"))
            result.append(item)
        return result

    def run(self, run_id: str) -> dict[str, Any]:
        row = self.conn.execute(
            "SELECT * FROM runs WHERE run_id = ?", (run_id,)
        ).fetchone()
        if not row:
            raise KeyError(f"run not found: {run_id}")
        return dict(row)
