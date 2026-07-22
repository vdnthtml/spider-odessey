from __future__ import annotations

import json
import sqlite3
from hashlib import sha256
from pathlib import Path
from threading import RLock
from typing import Any, cast

CLOCK = "2026-07-12T12:00:00+00:00"


class Store:
    """Tenant-scoped local fixture ledger. Receipts are insert-only; reset never deletes audit history."""

    def __init__(self, path: Path | None = None) -> None:
        self.path = path or Path(__file__).parents[1] / "data" / "revenue-pipeline.sqlite3"
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = RLock()
        self._initialize()

    def _connect(self) -> sqlite3.Connection:
        con = sqlite3.connect(self.path)
        con.execute("PRAGMA foreign_keys=ON")
        return con

    def _initialize(self) -> None:
        with self._connect() as con:
            con.executescript(
                """
                CREATE TABLE IF NOT EXISTS decisions (
                  tenant TEXT NOT NULL, recommendation TEXT NOT NULL, version INTEGER NOT NULL,
                  payload TEXT NOT NULL, PRIMARY KEY(tenant,recommendation,version));
                CREATE TABLE IF NOT EXISTS receipts (
                  seq INTEGER PRIMARY KEY AUTOINCREMENT, tenant TEXT NOT NULL,
                  receipt_id TEXT NOT NULL, payload TEXT NOT NULL,
                  UNIQUE(tenant,receipt_id));
                CREATE TABLE IF NOT EXISTS runs (
                  tenant TEXT NOT NULL, run_type TEXT NOT NULL, run_id TEXT NOT NULL,
                  payload TEXT NOT NULL, PRIMARY KEY(tenant,run_type,run_id));
                """
            )

    @staticmethod
    def complete_receipt(receipt: dict[str, Any]) -> dict[str, Any]:
        tenant = str(receipt.get("tenant_id", "TENANT-A"))
        operation = str(receipt["operation"])
        rid = str(
            receipt.get("receipt_id")
            or "RCP-" + sha256(f"{tenant}:{operation}".encode()).hexdigest()[:12].upper()
        )
        return {
            "receipt_id": rid,
            "tenant_id": tenant,
            "operation": operation,
            "actor_type": receipt.get("actor_type", "system"),
            "actor_id_token": receipt.get("actor_id_token", "SYSTEM-FIXTURE"),
            "input_ids": receipt.get("input_ids", []),
            "output_ids": receipt.get("output_ids", []),
            "policy_snapshot_id": receipt.get("policy_snapshot_id", "POL-FIXTURE-1"),
            "decision": receipt.get("decision", "recorded"),
            "reason": receipt.get("reason", "fixture_operation"),
            "started_at": receipt.get("started_at", CLOCK),
            "completed_at": receipt.get("completed_at", CLOCK),
            "external_effect": False,
            "correlation_id": receipt.get("correlation_id", "COR-FIXTURE"),
            "model_version": receipt.get("model_version"),
            "prior_receipt_id": receipt.get("prior_receipt_id"),
        }

    def append_receipt(self, receipt: dict[str, Any]) -> dict[str, Any]:
        complete = self.complete_receipt(receipt)
        with self.lock, self._connect() as con:
            con.execute(
                "INSERT OR IGNORE INTO receipts(tenant,receipt_id,payload) VALUES(?,?,?)",
                (
                    complete["tenant_id"],
                    complete["receipt_id"],
                    json.dumps(complete, sort_keys=True),
                ),
            )
            row = con.execute(
                "SELECT payload FROM receipts WHERE tenant=? AND receipt_id=?",
                (complete["tenant_id"], complete["receipt_id"]),
            ).fetchone()
        assert row is not None
        return cast(dict[str, Any], json.loads(row[0]))

    def list_receipts(self, tenant: str) -> list[dict[str, Any]]:
        with self._connect() as con:
            rows = con.execute(
                "SELECT payload FROM receipts WHERE tenant=? ORDER BY seq", (tenant,)
            ).fetchall()
        return [json.loads(row[0]) for row in rows]

    @property
    def receipts(self) -> list[dict[str, Any]]:
        with self._connect() as con:
            rows = con.execute("SELECT payload FROM receipts ORDER BY seq").fetchall()
        return [json.loads(row[0]) for row in rows]

    def reset(self, tenant: str = "TENANT-A") -> None:
        with self.lock, self._connect() as con:
            con.execute("DELETE FROM decisions WHERE tenant=?", (tenant,))
            con.execute("DELETE FROM runs WHERE tenant=?", (tenant,))

    def decide(self, tenant: str, rec: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        with self.lock, self._connect() as con:
            prior = con.execute(
                "SELECT payload FROM decisions WHERE tenant=? AND recommendation=? AND version=?",
                (tenant, rec, payload["expected_version"]),
            ).fetchone()
            if prior:
                return 200, json.loads(prior[0])
            if payload["expected_version"] != 1:
                receipt = self.append_receipt(
                    {
                        "receipt_id": f"RCP-STALE-{rec}",
                        "tenant_id": tenant,
                        "operation": "recommendation_decision_blocked",
                        "decision": "blocked",
                        "reason": "stale_version",
                    }
                )
                return 409, {
                    "error_code": "stale_version",
                    "safe_message": "Reload the current recommendation.",
                    "retryable": True,
                    "blocked_by": ["optimistic_concurrency"],
                    "receipt_id": receipt["receipt_id"],
                    "correlation_id": receipt["correlation_id"],
                }
            receipt = self.append_receipt(
                {
                    "receipt_id": f"RCP-DEC-{rec}-V1",
                    "tenant_id": tenant,
                    "operation": "recommendation_decision",
                    "actor_type": "operator",
                    "actor_id_token": payload["operator_id_token"],
                    "input_ids": [rec],
                    "output_ids": [rec],
                    "decision": payload["decision"],
                    "reason": payload["reason_code"],
                    "model_version": "kuber-1.0.0",
                }
            )
            result = {
                **receipt,
                "state": "outcome_pending"
                if payload["decision"] == "approved_for_simulation"
                else payload["decision"],
                "version": 2,
            }
            con.execute(
                "INSERT INTO decisions VALUES(?,?,?,?)",
                (tenant, rec, 1, json.dumps(result, sort_keys=True)),
            )
            return 200, result

    def append(self, receipt: dict[str, Any]) -> None:
        self.append_receipt(receipt)

    def save_run(self, tenant: str, run_type: str, run_id: str, payload: dict[str, Any]) -> None:
        with self.lock, self._connect() as con:
            con.execute(
                "INSERT OR IGNORE INTO runs VALUES(?,?,?,?)",
                (tenant, run_type, run_id, json.dumps(payload, sort_keys=True)),
            )

    def get_run(self, tenant: str, run_type: str, run_id: str) -> dict[str, Any] | None:
        with self._connect() as con:
            row = con.execute(
                "SELECT payload FROM runs WHERE tenant=? AND run_type=? AND run_id=?",
                (tenant, run_type, run_id),
            ).fetchone()
        return json.loads(row[0]) if row else None

    def run_count(self, tenant: str, run_type: str) -> int:
        with self._connect() as con:
            row = con.execute(
                "SELECT COUNT(*) FROM runs WHERE tenant=? AND run_type=?", (tenant, run_type)
            ).fetchone()
        return int(row[0]) if row else 0
