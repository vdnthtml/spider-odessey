from __future__ import annotations

import json
import sqlite3
import threading
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal, cast

from .contracts import (
    ApprovalDecision,
    AuthorityOpportunity,
    ChangeProposal,
    DryRunReceipt,
    canonical_hash,
)
from .domain import current_policy_hash, load_fixture_pack, materialize, proposal_hash_basis

_SCHEMA_LOCK = threading.RLock()
_AUDIT_TABLES = {"decisions", "receipts", "revocations"}
_WORKING_TABLES = {"runs", "opportunities", "proposals", "pages", "metrics", "invalidations"}
_ALL_TABLES = _AUDIT_TABLES | _WORKING_TABLES


def _decision_basis(
    proposal: dict[str, Any], approver: str, decision: str, reason: str
) -> dict[str, str]:
    return {
        "proposal_digest": proposal["proposal_hash"],
        "preview_digest": proposal["diff_hash"],
        "target_snapshot_digest": proposal["target_snapshot_hash"],
        "approver": approver,
        "decision": decision,
        "reason": reason,
    }


def _stored_decision_basis(decision: dict[str, Any]) -> dict[str, str]:
    return {
        "proposal_digest": decision["proposal_hash"],
        "preview_digest": decision["preview_hash"],
        "target_snapshot_digest": decision["target_snapshot_hash"],
        "approver": decision["approver"],
        "decision": decision["decision"],
        "reason": decision["reason"],
    }


def _receipt_id(basis: dict[str, str]) -> str:
    return f"receipt-{canonical_hash({'site_id': 'site-example', **basis})}"


def _idempotency_key(proposal_hash: str, target_hash: str, decision_hash: str) -> str:
    return canonical_hash(
        {
            "site_id": "site-example",
            "proposal_digest": proposal_hash,
            "target_snapshot_digest": target_hash,
            "decision_digest": decision_hash,
        }
    )


class Store:
    def __init__(self, path: str | Path) -> None:
        self.path = str(path)
        self._local = threading.local()
        self._memory_connection: sqlite3.Connection | None = None
        self.fail_receipt_persistence = False
        with _SCHEMA_LOCK:
            self._initialize()

    @property
    def connection(self) -> sqlite3.Connection:
        if self.path == ":memory:":
            if self._memory_connection is None:
                self._memory_connection = sqlite3.connect(
                    ":memory:", timeout=30, isolation_level=None, check_same_thread=False
                )
                self._memory_connection.row_factory = sqlite3.Row
                self._memory_connection.execute("PRAGMA busy_timeout=30000")
            return self._memory_connection
        connection = getattr(self._local, "connection", None)
        if connection is None:
            connection = sqlite3.connect(
                self.path, timeout=30, isolation_level=None, check_same_thread=False
            )
            connection.row_factory = sqlite3.Row
            connection.execute("PRAGMA busy_timeout=30000")
            self._local.connection = connection
        return cast(sqlite3.Connection, connection)

    def _initialize(self) -> None:
        connection = self.connection
        if self.path != ":memory:":
            connection.execute("PRAGMA journal_mode=WAL")
        for table in sorted(_ALL_TABLES):
            connection.execute(
                f"CREATE TABLE IF NOT EXISTS {table} (id TEXT PRIMARY KEY, payload TEXT NOT NULL)"
            )
            connection.execute(
                f"CREATE TRIGGER IF NOT EXISTS {table}_no_update "
                f"BEFORE UPDATE ON {table} BEGIN "
                "SELECT RAISE(ABORT, 'append-only'); END"
            )
            connection.execute(
                f"CREATE TRIGGER IF NOT EXISTS {table}_no_delete "
                f"BEFORE DELETE ON {table} BEGIN "
                "SELECT RAISE(ABORT, 'append-only'); END"
            )

    def _validated(self, table: str, item: dict[str, Any]) -> dict[str, Any]:
        model = {
            "opportunities": AuthorityOpportunity,
            "proposals": ChangeProposal,
            "decisions": ApprovalDecision,
            "receipts": DryRunReceipt,
        }.get(table)
        if model is None:
            return item
        return cast(dict[str, Any], cast(Any, model).model_validate(item).model_dump(mode="json"))

    def insert(self, table: str, item: dict[str, Any]) -> None:
        if table not in _ALL_TABLES:
            raise ValueError("unknown table")
        validated = self._validated(table, item)
        self.connection.execute(
            f"INSERT OR IGNORE INTO {table}(id,payload) VALUES (?,?)",
            (validated["id"], json.dumps(validated, sort_keys=True)),
        )

    def get(self, table: str, item_id: str) -> dict[str, Any] | None:
        if table not in _ALL_TABLES:
            raise ValueError("unknown table")
        row = self.connection.execute(
            f"SELECT payload FROM {table} WHERE id=?", (item_id,)
        ).fetchone()
        return cast(dict[str, Any], json.loads(row[0])) if row else None

    def all(self, table: str) -> list[dict[str, Any]]:
        if table not in _ALL_TABLES:
            raise ValueError("unknown table")
        rows = self.connection.execute(f"SELECT payload FROM {table} ORDER BY id").fetchall()
        return [cast(dict[str, Any], json.loads(row[0])) for row in rows]

    def count(self, table: str) -> int:
        if table not in _ALL_TABLES:
            raise ValueError("unknown table")
        return int(self.connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])

    def run_fixture(self, fixture_id: str) -> dict[str, Any]:
        result = materialize(fixture_id)
        with _SCHEMA_LOCK:
            self.connection.execute("BEGIN IMMEDIATE")
            try:
                self.insert("pages", result["page"])
                for opportunity in result["opportunities"]:
                    self.insert("opportunities", opportunity)
                for proposal in result["proposals"]:
                    self.insert("proposals", proposal)
                self.connection.execute("COMMIT")
            except Exception:
                self.connection.execute("ROLLBACK")
                raise
        if result.get("preapproved") and result["proposals"]:
            proposal = result["proposals"][0]
            try:
                decision, receipt = self.decide(
                    proposal, "Fixture Operator", "approve", "Fixture acceptance"
                )
            except ValueError as exc:
                if str(exc) not in {"decision revoked", "decision expired"}:
                    raise
                basis = _decision_basis(
                    proposal, "Fixture Operator", "approve", "Fixture acceptance"
                )
                decision_id = f"decision-{canonical_hash(basis)}"
                recovered = self.get("decisions", decision_id)
                if recovered is None:
                    raise
                decision = recovered
                receipt = None
                lifecycle = "EXPIRED" if str(exc) == "decision expired" else "REVOKED"
                result["reason_code"] = f"APPROVAL_{lifecycle}"
                result["state"] = lifecycle.lower()
                result["approval_enabled"] = False
                result["preapproved"] = False
            result["decision"] = decision
            result["receipt"] = receipt
        self.insert("runs", {"id": result["id"], **result})
        return self.get("runs", result["id"]) or result

    def bootstrap_proposal_for_test(self) -> dict[str, Any]:
        return cast(dict[str, Any], self.run_fixture("OA-F10")["proposals"][0])

    def current_target_hash(self, proposal: dict[str, Any]) -> str:
        invalidations = [
            item for item in self.all("invalidations") if item["proposal_id"] == proposal["id"]
        ]
        return (
            invalidations[-1]["current_target_hash"]
            if invalidations
            else cast(str, proposal["target_snapshot_hash"])
        )

    def invalidate_target(self, proposal_id: str, current_target_hash: str) -> dict[str, Any]:
        proposal = self.get("proposals", proposal_id)
        if not proposal:
            raise KeyError(proposal_id)
        event_hash = canonical_hash({"proposal_id": proposal_id, "hash": current_target_hash})
        event = {
            "id": f"target-drift-{event_hash}",
            "proposal_id": proposal_id,
            "approved_target_hash": proposal["target_snapshot_hash"],
            "current_target_hash": current_target_hash,
            "reason_code": "TARGET_CHANGED",
            "observed_at": datetime.now(UTC).isoformat(),
        }
        self.insert("invalidations", event)
        return event

    def decide(
        self,
        proposal: dict[str, Any],
        approver: str,
        decision: Literal["approve", "reject", "hold"],
        reason: str = "",
    ) -> tuple[dict[str, Any], dict[str, Any] | None]:
        if decision not in {"approve", "reject", "hold"}:
            raise ValueError("invalid decision")
        if canonical_hash(proposal_hash_basis(proposal)) != proposal["proposal_hash"]:
            raise ValueError("PROPOSAL_DRIFT")
        if proposal["policy_hash"] != current_policy_hash():
            raise ValueError("POLICY_CHANGED")
        expiry = datetime.fromisoformat(proposal["expires_at"].replace("Z", "+00:00"))
        if expiry <= datetime.now(UTC):
            raise ValueError("proposal expired")
        if self.current_target_hash(proposal) != proposal["target_snapshot_hash"]:
            raise ValueError("TARGET_CHANGED")
        basis = _decision_basis(proposal, approver, decision, reason)
        decision_hash = canonical_hash(basis)
        decision_id = f"decision-{decision_hash}"
        receipt_id = _receipt_id(basis)
        existing_decision = self.get("decisions", decision_id)
        if existing_decision:
            if (
                existing_decision["proposal_id"] != proposal["id"]
                or existing_decision["proposal_hash"] != proposal["proposal_hash"]
            ):
                raise ValueError("decision identity collision")
            self._assert_decision_active(existing_decision)
            return existing_decision, self.get(
                "receipts", receipt_id
            ) if decision == "approve" else None
        decision_item = ApprovalDecision(
            id=decision_id,
            proposal_hash=proposal["proposal_hash"],
            preview_hash=proposal["diff_hash"],
            target_snapshot_hash=proposal["target_snapshot_hash"],
            approver=approver,
            decision=decision,
            reason=reason,
            decision_hash=decision_hash,
            proposal_id=proposal["id"],
            decided_at=(
                proposal["observed_at"]
                if approver == "Fixture Operator" and reason == "Fixture acceptance"
                else datetime.now(UTC)
            ),
            expires_at=expiry,
            source_ref=proposal.get("source_ref", "synthetic"),
        ).model_dump(mode="json")
        receipt = None
        if decision == "approve":
            receipt = DryRunReceipt(
                id=receipt_id,
                decision_id=decision_id,
                proposal_id=proposal["id"],
                proposal_hash=proposal["proposal_hash"],
                decision_hash=decision_hash,
                preview_hash=proposal["diff_hash"],
                target_snapshot_hash=proposal["target_snapshot_hash"],
                idempotency_key=_idempotency_key(
                    proposal["proposal_hash"],
                    proposal["target_snapshot_hash"],
                    decision_hash,
                ),
                before_hash=canonical_hash(proposal["before"]),
                after_hash=canonical_hash(proposal["after"]),
                network_calls=0,
                external_writes=0,
                status="dry_run_only",
                verification="Executor unavailable; no external effects",
                source_ref=proposal.get("source_ref", "synthetic"),
            ).model_dump(mode="json")
        with _SCHEMA_LOCK:
            self.connection.execute("BEGIN IMMEDIATE")
            try:
                # Recheck under the write lock so contradictory concurrent terminals cannot win.
                same = self.get("decisions", decision_id)
                if same:
                    if (
                        same["proposal_id"] != proposal["id"]
                        or same["proposal_hash"] != proposal["proposal_hash"]
                    ):
                        raise ValueError("decision identity collision")
                    self._assert_decision_active(same)
                    self.connection.execute("COMMIT")
                    return same, self.get("receipts", receipt_id) if decision == "approve" else None
                concurrent = [
                    item for item in self.all("decisions") if item["proposal_id"] == proposal["id"]
                ]
                if any(item["decision"] in {"approve", "reject"} for item in concurrent):
                    raise ValueError(
                        "proposal already has a terminal decision; create a new proposal version"
                    )
                if decision == "hold" and concurrent:
                    raise ValueError("proposal is already on hold")
                if decision == "approve" and self.fail_receipt_persistence:
                    raise RuntimeError("receipt persistence blocked")
                self.insert("decisions", decision_item)
                if receipt is not None:
                    self.insert("receipts", receipt)
                self.connection.execute("COMMIT")
            except Exception:
                self.connection.execute("ROLLBACK")
                raise
        return self.get("decisions", decision_id) or decision_item, self.get(
            "receipts", receipt_id
        ) if receipt else None

    def _assert_decision_active(self, decision: dict[str, Any]) -> None:
        if datetime.fromisoformat(decision["expires_at"].replace("Z", "+00:00")) <= datetime.now(
            UTC
        ):
            raise ValueError("decision expired")
        if any(item["decision_id"] == decision["id"] for item in self.all("revocations")):
            raise ValueError("decision revoked")

    def revoke_decision(self, decision_id: str, actor: str, reason: str) -> dict[str, Any]:
        if not self.get("decisions", decision_id):
            raise KeyError(decision_id)
        basis = {"decision_id": decision_id, "actor": actor, "reason": reason}
        event = {
            "id": f"revocation-{canonical_hash(basis)}",
            **basis,
            "revoked_at": datetime.now(UTC).isoformat(),
        }
        self.insert("revocations", event)
        return self.get("revocations", event["id"]) or event

    def validate_receipt(self, receipt_id: str) -> dict[str, Any]:
        receipt = self.get("receipts", receipt_id)
        if not receipt:
            raise KeyError(receipt_id)
        decision = self.get("decisions", receipt["decision_id"])
        if not decision:
            raise ValueError("receipt decision missing")
        self._assert_decision_active(decision)
        basis = _stored_decision_basis(decision)
        expected_decision_hash = canonical_hash(basis)
        expected_receipt_id = _receipt_id(basis)
        expected_idempotency = _idempotency_key(
            decision["proposal_hash"],
            decision["target_snapshot_hash"],
            expected_decision_hash,
        )
        checks: list[bool] = [
            decision["id"] == f"decision-{expected_decision_hash}",
            decision["decision_hash"] == expected_decision_hash,
            receipt["id"] == expected_receipt_id,
            receipt["decision_id"] == decision["id"],
            receipt["proposal_id"] == decision["proposal_id"],
            receipt["proposal_hash"] == decision["proposal_hash"],
            receipt["decision_hash"] == expected_decision_hash,
            receipt["preview_hash"] == decision["preview_hash"],
            receipt["target_snapshot_hash"] == decision["target_snapshot_hash"],
            receipt["idempotency_key"] == expected_idempotency,
            receipt["network_calls"] == 0,
            receipt["external_writes"] == 0,
            receipt["status"] == "dry_run_only",
        ]
        proposal = self.get("proposals", decision["proposal_id"])
        if proposal is not None:
            checks.extend(
                [
                    canonical_hash(proposal_hash_basis(proposal)) == decision["proposal_hash"],
                    proposal["diff_hash"] == decision["preview_hash"],
                    proposal["target_snapshot_hash"] == decision["target_snapshot_hash"],
                    receipt["before_hash"] == canonical_hash(proposal["before"]),
                    receipt["after_hash"] == canonical_hash(proposal["after"]),
                ]
            )
        if not all(checks):
            raise ValueError("receipt integrity check failed")
        return receipt

    def reset(self) -> None:
        """Clear working projections, preserve immutable audit, then seed raw scenarios."""
        with _SCHEMA_LOCK:
            self.connection.execute("BEGIN IMMEDIATE")
            try:
                for table in sorted(_WORKING_TABLES):
                    self.connection.execute(f"DROP TRIGGER IF EXISTS {table}_no_delete")
                    self.connection.execute(f"DELETE FROM {table}")
                    self.connection.execute(
                        f"CREATE TRIGGER {table}_no_delete BEFORE DELETE ON {table} "
                        "BEGIN SELECT RAISE(ABORT, 'append-only'); END"
                    )
                self.connection.execute("COMMIT")
            except Exception:
                self.connection.execute("ROLLBACK")
                raise
        for scenario in load_fixture_pack():
            self.run_fixture(scenario.id)
