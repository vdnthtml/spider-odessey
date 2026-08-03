from __future__ import annotations

import hashlib
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Any, Iterator, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, ValidationError, model_validator

from .connectors import GoogleCalendarSimulator, HubSpotSimulator, SlackSimulator
from .models import ApprovalGrant, EvidenceItem, ExecutionReceipt, LeakCase, OutcomeObservation, RepairProposal, ValueSummary

TENANT = "tenant-demo-001"
RESET_CLOCK = "2026-01-15T12:00:00.000000Z"
TRACE = "trace-rapid-01"
FIXTURE_APPROVER = "fixture-operator"
FIXTURE_DIR = Path(__file__).resolve().parents[4] / "fixtures" / "demo"
EVIDENCE_HASH_FIELDS = (
    "source_system",
    "source_object_type",
    "source_object_id",
    "observed_at",
    "predicate",
    "value",
)
CASE_UI_METADATA = {
    "RL-001": {
        "action_class": "EXECUTABLE_REPAIR",
        "boundary": "Only the stored HubSpot SIMULATOR owner assignment can execute.",
    },
    "RL-002": {
        "action_class": "ESCALATION_ONLY",
        "boundary": "CRM record creation is not available. Create an internal investigation task only.",
    },
    "RL-003": {
        "action_class": "ESCALATION_ONLY",
        "boundary": "Internal task and Slack SIMULATOR escalation only. No email, call, or sequence action.",
    },
}


def require_nonempty_unpadded(value: str) -> str:
    if not value or value != value.strip():
        raise ValueError("value must be nonempty and have no surrounding whitespace")
    return value


NonEmptyString = Annotated[str, AfterValidator(require_nonempty_unpadded)]


class FixtureExposure(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    currency: Literal["USD"]
    min: str = Field(pattern=r"^(0|[1-9][0-9]*)\.[0-9]{2}$")
    max: str = Field(pattern=r"^(0|[1-9][0-9]*)\.[0-9]{2}$")

    @model_validator(mode="after")
    def ordered_range(self) -> "FixtureExposure":
        if Decimal(self.min) > Decimal(self.max):
            raise ValueError("exposure min exceeds max")
        return self


class FixtureInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    tenant_id: Literal["tenant-demo-001"]
    subject_id: NonEmptyString
    form_object: NonEmptyString
    qualified: Literal[True]
    exposure: FixtureExposure


class RL001Fixture(FixtureInput):
    id: Literal["RL-001"]
    crm_object: NonEmptyString
    region: NonEmptyString
    owner_before: None
    expected_owner: NonEmptyString
    case_type: Literal["INVALID_CRM_OWNER"]


class RL002Fixture(FixtureInput):
    id: Literal["RL-002"]
    crm_object: None
    allowed_action: Literal["INTERNAL_INVESTIGATION_TASK"]
    crm_create_allowed: Literal[False]
    case_type: Literal["FORM_MISSING_FROM_CRM"]


class RL003Fixture(FixtureInput):
    id: Literal["RL-003"]
    crm_object: NonEmptyString
    region: NonEmptyString
    owner: NonEmptyString
    elapsed_without_valid_activity_minutes: int = Field(gt=60)
    outward_consent: Literal["UNKNOWN"]
    allowed_actions: list[Literal["INTERNAL_TASK", "SLACK_SIMULATOR_ESCALATION"]]
    outward_contact_allowed: Literal[False]
    case_type: Literal["QUALIFIED_LEAD_SLA_BREACH"]


FIXTURE_MODELS = {"RL-001": RL001Fixture, "RL-002": RL002Fixture, "RL-003": RL003Fixture}


class HubSpotVerificationEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    provider_request_id: str
    post_state: dict[str, Any]
    matches_requested_change: bool
    interface: Literal["HubSpotSimulator.verify"]


class HubSpotExecutionEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    provider_request_id: str
    pre_state: dict[str, Any]
    requested_change: dict[str, Any]
    interface: Literal["HubSpotSimulator.execute"]
    verification: HubSpotVerificationEvidence | None = None


class InternalInvestigationEffect(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    case_id: Literal["RL-002"]
    provider_request_id: Literal["internal-task-sim-request-002"]
    internal_task: Literal[True]
    crm_created: Literal[False]
    outward_contact: Literal[False]
    status: Literal["SIMULATED_INTERNAL_ONLY"]


class SlackVerificationEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    provider_request_id: Literal["slack-sim-request-003"]
    internal_only: Literal[True]
    outward_contact: Literal[False]
    interface: Literal["SlackSimulator.verify"]


class SlackEscalationEffect(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    case_id: Literal["RL-003"]
    provider_request_id: Literal["slack-sim-request-003"]
    internal_task: Literal[True]
    slack_simulator_alert: Literal[True]
    outward_contact: Literal[False]
    status: Literal["SIMULATED_INTERNAL_ONLY"]
    interface: Literal["SlackSimulator.execute"]
    verification: SlackVerificationEvidence


class DomainError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 409):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def canonical_json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def content_hash(value: Any) -> str:
    return "sha256:" + hashlib.sha256(canonical_json(value).encode("utf-8")).hexdigest()


def parse_time(value: str) -> datetime:
    return datetime.fromisoformat(value.removesuffix("Z") + "+00:00")


def format_time(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def base(identifier: str, created_at: str = RESET_CLOCK) -> dict[str, Any]:
    return {"id": identifier, "tenant_id": TENANT, "created_at": created_at, "trace_id": TRACE}


class Store:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.simulation_mode = "NORMAL"
        self._initialize()

    @contextmanager
    def connection(self) -> Iterator[sqlite3.Connection]:
        connection = sqlite3.connect(self.path)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def _initialize(self) -> None:
        schema = """
        CREATE TABLE IF NOT EXISTS evidence (tenant_id TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (tenant_id,id));
        CREATE TABLE IF NOT EXISTS cases (tenant_id TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (tenant_id,id));
        CREATE TABLE IF NOT EXISTS proposals (
            tenant_id TEXT NOT NULL, id TEXT NOT NULL, case_id TEXT NOT NULL, payload TEXT NOT NULL,
            PRIMARY KEY (tenant_id,id),
            UNIQUE (tenant_id,case_id),
            FOREIGN KEY (tenant_id,case_id) REFERENCES cases (tenant_id,id)
        );
        CREATE TABLE IF NOT EXISTS approvals (
            tenant_id TEXT NOT NULL, id TEXT NOT NULL, proposal_id TEXT NOT NULL,
            approved_at TEXT NOT NULL, expires_at TEXT NOT NULL, payload TEXT NOT NULL,
            PRIMARY KEY (tenant_id,id),
            UNIQUE (tenant_id,proposal_id),
            FOREIGN KEY (tenant_id,proposal_id) REFERENCES proposals (tenant_id,id)
        );
        CREATE TABLE IF NOT EXISTS effects (tenant_id TEXT NOT NULL, idempotency_key TEXT NOT NULL, provider_request_id TEXT NOT NULL, status TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (tenant_id,idempotency_key));
        CREATE TABLE IF NOT EXISTS receipts (
            tenant_id TEXT NOT NULL, id TEXT NOT NULL, proposal_id TEXT NOT NULL, proposal_hash TEXT NOT NULL, payload TEXT NOT NULL,
            PRIMARY KEY (tenant_id,id), UNIQUE (tenant_id,proposal_id),
            FOREIGN KEY (tenant_id,proposal_id) REFERENCES proposals (tenant_id,id)
        );
        CREATE TABLE IF NOT EXISTS outcomes (
            tenant_id TEXT NOT NULL, id TEXT NOT NULL, case_id TEXT NOT NULL, payload TEXT NOT NULL,
            PRIMARY KEY (tenant_id,id),
            UNIQUE (tenant_id,case_id),
            FOREIGN KEY (tenant_id,case_id) REFERENCES cases (tenant_id,id)
        );
        CREATE TABLE IF NOT EXISTS connector_state (tenant_id TEXT NOT NULL, connector TEXT NOT NULL, object_id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (tenant_id,connector,object_id));
        CREATE TABLE IF NOT EXISTS system_flags (tenant_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (tenant_id,key));
        """
        with self.connection() as connection:
            version = connection.execute("PRAGMA user_version").fetchone()[0]
            if version < 4:
                connection.executescript(
                    """
                    DROP TABLE IF EXISTS approvals;
                    DROP TABLE IF EXISTS receipts;
                    DROP TABLE IF EXISTS effects;
                    DROP TABLE IF EXISTS outcomes;
                    DROP TABLE IF EXISTS proposals;
                    DROP TABLE IF EXISTS evidence;
                    DROP TABLE IF EXISTS cases;
                    DROP TABLE IF EXISTS connector_state;
                    DROP TABLE IF EXISTS system_flags;
                    """
                )
            connection.executescript(schema)
            connection.execute("PRAGMA user_version = 4")

    def reset(self, tenant_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            for table in ("approvals", "receipts", "effects", "outcomes", "proposals", "evidence", "cases", "connector_state", "system_flags"):
                connection.execute(f"DELETE FROM {table} WHERE tenant_id=?", (TENANT,))
            fixture = load_fixture_inputs()
            rl1, rl2, rl3 = fixture["RL-001"], fixture["RL-002"], fixture["RL-003"]
            connection.executemany(
                "INSERT INTO system_flags (tenant_id,key,value) VALUES (?,?,?)",
                [(TENANT, "clock", RESET_CLOCK), (TENANT, "kill_switch", "false"), (TENANT, "has_run", "false")],
            )
            states = [
                (TENANT, "HubSpot", rl1["crm_object"], canonical_json({"owner": rl1["owner_before"]})),
                (TENANT, "HubSpot", rl3["crm_object"], canonical_json({"owner": rl3["owner"], "last_valid_activity": None})),
                (TENANT, "Webflow", rl1["form_object"], canonical_json({"qualified": rl1["qualified"], "region": rl1["region"]})),
                (TENANT, "Webflow", rl2["form_object"], canonical_json({"qualified": rl2["qualified"]})),
                (TENANT, "Webflow", rl3["form_object"], canonical_json({"qualified": rl3["qualified"], "region": rl3["region"]})),
            ]
            connection.executemany("INSERT INTO connector_state VALUES (?,?,?,?)", states)
        self.simulation_mode = "NORMAL"
        return {"status": "RESET", "clock": RESET_CLOCK, "tenant_id": TENANT}

    def run(self, tenant_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            if self._flag(connection, "has_run") == "true":
                return self.run_summary(connection)
            evidence, cases, proposals = build_fixture_oracle()
            connection.executemany(
                "INSERT INTO evidence VALUES (?,?,?)",
                [(TENANT, item["id"], canonical_json(item)) for item in evidence],
            )
            connection.executemany(
                "INSERT INTO cases VALUES (?,?,?)",
                [(TENANT, item["id"], canonical_json(item)) for item in cases],
            )
            connection.executemany(
                "INSERT INTO proposals VALUES (?,?,?,?)",
                [(TENANT, item["id"], item["case_id"], canonical_json(item)) for item in proposals],
            )
            self._set_flag(connection, "has_run", "true")
            return self.run_summary(connection)

    def run_summary(self, connection: sqlite3.Connection | None = None) -> dict[str, Any]:
        owns = connection is None
        connection = connection or sqlite3.connect(self.path)
        try:
            case_count = connection.execute("SELECT COUNT(*) FROM cases WHERE tenant_id=?", (TENANT,)).fetchone()[0]
            executable_count = connection.execute(
                "SELECT COUNT(*) FROM proposals WHERE tenant_id=? AND json_extract(payload,'$.operation')='ASSIGN_OWNER'",
                (TENANT,),
            ).fetchone()[0]
            result = {
                "tenant_id": TENANT,
                "mode": "FIXTURE",
                "case_count": case_count,
                "executable_count": executable_count,
                "escalation_count": case_count - executable_count,
                "counters": {table: connection.execute(f"SELECT COUNT(*) FROM {table} WHERE tenant_id=?", (TENANT,)).fetchone()[0] for table in ("approvals", "effects", "receipts", "outcomes")},
            }
            return result
        finally:
            if owns:
                connection.close()

    def list_cases(self, tenant_id: str) -> list[dict[str, Any]]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            rows = connection.execute("SELECT tenant_id,id,payload FROM cases WHERE tenant_id=? ORDER BY id", (TENANT,)).fetchall()
            return [
                self._case_detail(
                    connection,
                    self._validate_projection_row(LeakCase, json.loads(row["payload"]), row["tenant_id"], row["id"]),
                )
                for row in rows
            ]

    def get_case(self, tenant_id: str, case_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            row = connection.execute("SELECT tenant_id,id,payload FROM cases WHERE tenant_id=? AND id=?", (TENANT, case_id)).fetchone()
            if not row:
                raise DomainError("CASE_NOT_FOUND", "Fixture case does not exist", 404)
            case = self._validate_projection_row(
                LeakCase, json.loads(row["payload"]), row["tenant_id"], row["id"], expected_id=case_id
            )
            return self._case_detail(connection, case)

    def _case_detail(self, connection: sqlite3.Connection, case: dict[str, Any]) -> dict[str, Any]:
        case = self._validate_projection(LeakCase, case)
        evidence = []
        for evidence_id in case["evidence_ids"]:
            row = connection.execute("SELECT tenant_id,id,payload FROM evidence WHERE tenant_id=? AND id=?", (TENANT, evidence_id)).fetchone()
            if not row:
                raise DomainError("PROJECTION_INVALID", f"Missing evidence projection: {evidence_id}", 500)
            evidence.append(self._validated_evidence_row(row, evidence_id))
        proposal_row = connection.execute(
            "SELECT tenant_id,id,case_id,payload FROM proposals WHERE tenant_id=? AND case_id=?", (TENANT, case["id"])
        ).fetchone()
        proposal = (
            self._validate_projection_row(
                RepairProposal,
                json.loads(proposal_row["payload"]),
                proposal_row["tenant_id"],
                proposal_row["id"],
                row_case_id=proposal_row["case_id"],
                expected_id=f"proposal-{case['id']}",
                expected_case_id=case["id"],
            )
            if proposal_row
            else None
        )
        receipt_row = connection.execute("SELECT payload FROM receipts WHERE tenant_id=? AND proposal_id=?", (TENANT, proposal["id"] if proposal else "")).fetchone()
        outcome_row = connection.execute(
            "SELECT tenant_id,id,case_id,payload FROM outcomes WHERE tenant_id=? AND case_id=?", (TENANT, case["id"])
        ).fetchone()
        receipt = self._validated_receipt_with_effect(connection, json.loads(receipt_row[0]), proposal) if receipt_row and proposal else None
        outcome = (
            self._validated_outcome(
                json.loads(outcome_row["payload"]),
                outcome_row["tenant_id"],
                outcome_row["id"],
                outcome_row["case_id"],
                receipt
            )
            if outcome_row
            else None
        )
        return {
            **case,
            **CASE_UI_METADATA[case["id"]],
            "evidence": evidence,
            "proposal": proposal,
            "receipt": receipt,
            "outcome": outcome,
        }

    def approve(self, tenant_id: str, case_id: str, expected_hash: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            connection.execute("BEGIN IMMEDIATE")
            self._require_case_evidence_integrity(connection, case_id)
            proposal = self._proposal(connection, case_id)
            if proposal["operation"] != "ASSIGN_OWNER":
                raise DomainError("CASE_NOT_EXECUTABLE", "This case is escalation-only")
            existing_effect = connection.execute(
                "SELECT 1 FROM effects WHERE tenant_id=? AND idempotency_key=?",
                (TENANT, proposal["idempotency_key"]),
            ).fetchone()
            if existing_effect:
                raise DomainError("CASE_TERMINAL", "A case with an execution attempt cannot be re-approved")
            current_hash = self.proposal_hash(proposal)
            if expected_hash != proposal["proposal_hash"] or current_hash != proposal["proposal_hash"]:
                raise DomainError("PROPOSAL_HASH_MISMATCH", "Approval must bind the current proposal hash")
            existing_approval = connection.execute(
                "SELECT 1 FROM approvals WHERE tenant_id=? AND proposal_id=?", (TENANT, proposal["id"])
            ).fetchone()
            if existing_approval:
                return self._require_active_approval(connection, proposal)
            now = self.clock(connection)
            expires = format_time(parse_time(now) + timedelta(seconds=proposal["approval_ttl_seconds"]))
            approval = {
                **base("approval-RL-001", now),
                "proposal_id": proposal["id"],
                "proposal_hash": proposal["proposal_hash"],
                "approved_by": FIXTURE_APPROVER,
                "approved_at": now,
                "expires_at": expires,
                "status": "ACTIVE",
            }
            approval = self._validate_projection(ApprovalGrant, approval)
            connection.execute(
                "INSERT INTO approvals (tenant_id,id,proposal_id,approved_at,expires_at,payload) VALUES (?,?,?,?,?,?)",
                (TENANT, approval["id"], proposal["id"], approval["approved_at"], approval["expires_at"], canonical_json(approval)),
            )
            self._set_case_status(connection, case_id, "APPROVED")
            self._set_proposal_status(connection, proposal, "APPROVED")
            self._set_flag(connection, "clock", format_time(parse_time(now) + timedelta(minutes=1)))
            return approval

    def execute(self, tenant_id: str, case_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            connection.execute("BEGIN IMMEDIATE")
            self._require_case_evidence_integrity(connection, case_id)
            proposal = self._proposal(connection, case_id)
            if proposal["operation"] != "ASSIGN_OWNER" or proposal["connector"] != "HubSpot SIMULATOR":
                raise DomainError("CASE_NOT_EXECUTABLE", "This case has no executable connector mutation")
            self._require_active_approval(connection, proposal)

            effect_row = connection.execute(
                "SELECT status,payload FROM effects WHERE tenant_id=? AND idempotency_key=?",
                (TENANT, proposal["idempotency_key"]),
            ).fetchone()
            if effect_row:
                if effect_row["status"] != "VERIFIED":
                    raise DomainError("RECONCILIATION_REQUIRED", "Provider result is ambiguous; retry is effect-safe")
                receipt = connection.execute(
                    "SELECT payload FROM receipts WHERE tenant_id=? AND proposal_id=?",
                    (TENANT, proposal["id"]),
                ).fetchone()
                if not receipt:
                    raise DomainError("RECONCILIATION_REQUIRED", "Verified effect is missing its receipt")
                return self._validated_receipt_with_effect(connection, json.loads(receipt[0]), proposal)

            provider_request_id = "hubspot-sim-request-001"
            simulator = self._hubspot_simulator(connection)
            execution = simulator.execute(proposal, provider_request_id)
            execution = self._validated_effect_payload(execution, provider_request_id, proposal)
            connection.execute(
                "INSERT INTO effects VALUES (?,?,?,?,?)",
                (TENANT, proposal["idempotency_key"], provider_request_id, "EXECUTING", canonical_json(execution)),
            )
            self._set_case_status(connection, case_id, "EXECUTING")
            if self.simulation_mode == "AMBIGUOUS":
                connection.execute(
                    "UPDATE effects SET status='RECONCILIATION_REQUIRED' WHERE tenant_id=? AND idempotency_key=?",
                    (TENANT, proposal["idempotency_key"]),
                )
                self._set_case_status(connection, case_id, "RECONCILIATION_REQUIRED")
                connection.commit()
                raise DomainError("RECONCILIATION_REQUIRED", "Provider result is ambiguous; reconcile before retry")

            verification = simulator.verify(proposal, provider_request_id)
            if not verification["matches_requested_change"]:
                connection.execute(
                    "UPDATE effects SET status='RECONCILIATION_REQUIRED', payload=? WHERE tenant_id=? AND idempotency_key=?",
                    (canonical_json({**execution, "verification": verification}), TENANT, proposal["idempotency_key"]),
                )
                self._set_case_status(connection, case_id, "RECONCILIATION_REQUIRED")
                connection.commit()
                raise DomainError("RECONCILIATION_REQUIRED", "Independent simulator verification did not match")
            return self._finalize_receipt(connection, proposal, execution, verification)

    def reconcile(self, tenant_id: str, case_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            connection.execute("BEGIN IMMEDIATE")
            self._require_case_evidence_integrity(connection, case_id)
            proposal = self._proposal(connection, case_id)
            self._require_active_approval(connection, proposal)
            effect_row = connection.execute(
                "SELECT provider_request_id,status,payload FROM effects WHERE tenant_id=? AND idempotency_key=?",
                (TENANT, proposal["idempotency_key"]),
            ).fetchone()
            if not effect_row:
                raise DomainError("RECONCILIATION_NOT_REQUIRED", "No ambiguous effect requires reconciliation")
            if effect_row["status"] == "VERIFIED":
                receipt = connection.execute(
                    "SELECT payload FROM receipts WHERE tenant_id=? AND proposal_id=?",
                    (TENANT, proposal["id"]),
                ).fetchone()
                if not receipt:
                    raise DomainError("RECONCILIATION_REQUIRED", "Verified effect is missing its receipt")
                return self._validated_receipt_with_effect(connection, json.loads(receipt[0]), proposal)
            if effect_row["status"] != "RECONCILIATION_REQUIRED":
                raise DomainError("RECONCILIATION_NOT_REQUIRED", "No ambiguous effect requires reconciliation")
            execution = self._validated_effect_payload(
                json.loads(effect_row["payload"]), effect_row["provider_request_id"], proposal
            )
            simulator = self._hubspot_simulator(connection)
            verification = simulator.verify(proposal, effect_row["provider_request_id"])
            if not verification["matches_requested_change"]:
                connection.execute(
                    "UPDATE effects SET payload=? WHERE tenant_id=? AND idempotency_key=?",
                    (canonical_json({**execution, "verification": verification}), TENANT, proposal["idempotency_key"]),
                )
                connection.commit()
                raise DomainError("RECONCILIATION_REQUIRED", "Simulator state still does not match the approved change")
            return self._finalize_receipt(connection, proposal, execution, verification)

    def _hubspot_simulator(self, connection: sqlite3.Connection) -> HubSpotSimulator:
        return HubSpotSimulator(
            read_object=lambda object_id: self._connector_object(connection, "HubSpot", object_id),
            write_object=lambda object_id, payload: self._set_connector_object(connection, "HubSpot", object_id, payload),
        )

    def _finalize_receipt(
        self,
        connection: sqlite3.Connection,
        proposal: dict[str, Any],
        execution: dict[str, Any],
        verification: dict[str, Any],
    ) -> dict[str, Any]:
        verified_at = format_time(parse_time(self.clock(connection)) + timedelta(minutes=1))
        receipt_payload = {
            **base("receipt-RL-001", verified_at),
            "proposal_id": proposal["id"],
            "proposal_hash": proposal["proposal_hash"],
            "provider_request_id": execution["provider_request_id"],
            "idempotency_key": proposal["idempotency_key"],
            "pre_state": execution["pre_state"],
            "requested_change": execution["requested_change"],
            "post_state": verification["post_state"],
            "verified_at": verified_at,
            "status": "VERIFIED",
        }
        receipt_payload["receipt_hash"] = self.receipt_hash(receipt_payload)
        receipt_payload = self._validated_receipt(receipt_payload, proposal)
        connection.execute(
            "INSERT INTO receipts VALUES (?,?,?,?,?)",
            (TENANT, receipt_payload["id"], proposal["id"], proposal["proposal_hash"], canonical_json(receipt_payload)),
        )
        effect_payload = self._validated_effect_payload(
            {**execution, "verification": verification}, execution["provider_request_id"], proposal
        )
        connection.execute(
            "UPDATE effects SET status='VERIFIED', payload=? WHERE tenant_id=? AND idempotency_key=?",
            (canonical_json(effect_payload), TENANT, proposal["idempotency_key"]),
        )
        self._set_case_status(connection, proposal["case_id"], "OBSERVING")
        self._set_proposal_status(connection, proposal, "VERIFIED")
        self._set_flag(connection, "clock", verified_at)
        return self._validated_receipt_with_effect(connection, receipt_payload, proposal)

    def escalate(self, tenant_id: str, case_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        if case_id not in {"RL-002", "RL-003"}:
            raise DomainError("CASE_NOT_EXECUTABLE", "Only escalation-only fixture cases use this transition")
        with self.connection() as connection:
            connection.execute("BEGIN IMMEDIATE")
            self._require_case_evidence_integrity(connection, case_id)
            if self._flag(connection, "kill_switch") == "true":
                raise DomainError("KILL_SWITCH_ACTIVE", "Fixture kill switch is active", 423)
            proposal = self._proposal(connection, case_id)
            existing = connection.execute(
                "SELECT provider_request_id,status,payload FROM effects WHERE tenant_id=? AND idempotency_key=?",
                (TENANT, proposal["idempotency_key"]),
            ).fetchone()
            if existing:
                return self._validated_escalation_effect(
                    case_id, json.loads(existing["payload"]), existing["provider_request_id"], existing["status"]
                )
            if case_id == "RL-002":
                payload = {
                    "case_id": case_id,
                    "provider_request_id": "internal-task-sim-request-002",
                    "internal_task": True,
                    "crm_created": False,
                    "outward_contact": False,
                    "status": "SIMULATED_INTERNAL_ONLY",
                }
            else:
                simulator = SlackSimulator()
                provider_request_id = "slack-sim-request-003"
                execution = simulator.execute(proposal, provider_request_id)
                verification = simulator.verify(proposal, provider_request_id)
                payload = {"case_id": case_id, **execution, "verification": verification}
            payload = self._validated_escalation_effect(
                case_id, payload, payload["provider_request_id"], "SIMULATED_INTERNAL_ONLY"
            )
            connection.execute(
                "INSERT INTO effects VALUES (?,?,?,?,?)",
                (TENANT, proposal["idempotency_key"], payload["provider_request_id"], "SIMULATED_INTERNAL_ONLY", canonical_json(payload)),
            )
            self._set_case_status(connection, case_id, "ESCALATED")
            return payload

    def advance_outcome(self, tenant_id: str, transition: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        if transition != "RL-001_MEETING_HELD":
            raise DomainError("OPERATION_NOT_ALLOWED", "Only the named fixture outcome can advance", 403)
        with self.connection() as connection:
            self._require_case_evidence_integrity(connection, "RL-001")
            receipt = connection.execute("SELECT payload FROM receipts WHERE tenant_id=? AND id='receipt-RL-001'", (TENANT,)).fetchone()
            if not receipt:
                raise DomainError("OUTCOME_NOT_AVAILABLE", "A verified receipt must exist first")
            proposal = self._proposal(connection, "RL-001")
            receipt_payload = self._validated_receipt_with_effect(connection, json.loads(receipt[0]), proposal)
            existing = connection.execute(
                "SELECT tenant_id,id,case_id,payload FROM outcomes WHERE tenant_id=? AND case_id='RL-001'", (TENANT,)
            ).fetchone()
            if existing:
                return self._validated_outcome(
                    json.loads(existing["payload"]),
                    existing["tenant_id"],
                    existing["id"],
                    existing["case_id"],
                    receipt_payload
                )
            observed = format_time(parse_time(receipt_payload["verified_at"]) + timedelta(days=7))
            calendar_verification = GoogleCalendarSimulator().verify(
                {"target": {"case_id": "RL-001"}}, "calendar-sim-observation-001"
            )
            outcome = {
                **base("outcome-RL-001", observed),
                "case_id": "RL-001",
                "metric": calendar_verification["metric"],
                "value": calendar_verification["value"],
                "source_system": "Google Calendar SIMULATOR",
                "observed_at": observed,
                "quality": calendar_verification["quality"],
            }
            outcome = self._validated_outcome(outcome, TENANT, "outcome-RL-001", "RL-001", receipt_payload)
            connection.execute("INSERT INTO outcomes VALUES (?,?,?,?)", (TENANT, outcome["id"], "RL-001", canonical_json(outcome)))
            self._set_case_status(connection, "RL-001", "MEASURED")
            self._set_flag(connection, "clock", observed)
            return outcome

    def receipt(self, tenant_id: str, case_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            self._require_case_evidence_integrity(connection, case_id)
            proposal = self._proposal(connection, case_id)
            row = connection.execute("SELECT payload FROM receipts WHERE tenant_id=? AND proposal_id=?", (TENANT, proposal["id"])).fetchone()
            if not row:
                raise DomainError("RECEIPT_NOT_FOUND", "No verified receipt exists", 404)
            return self._validated_receipt_with_effect(connection, json.loads(row[0]), proposal)

    def value_summary(self, tenant_id: str, case_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        case = self.get_case(TENANT, case_id)
        verified = case["receipt"] is not None
        observed = case["outcome"] is not None
        summary = {
            **base(f"value-{case_id}", self.current_clock()),
            "case_id": case_id,
            "exposure_min": case["exposure_min"],
            "exposure_max": case["exposure_max"],
            "currency": case["currency"],
            "verified_workflow_recovery": verified,
            "pipeline_observed": observed,
            "attributed_revenue": None,
            "attributed_revenue_status": "PENDING",
            "explanation": "Exposure is estimated. Workflow recovery is independently verified only after receipt. Meeting outcome is observed separately. Revenue is not attributed in RAPID-01.",
        }
        return self._validate_projection(ValueSummary, summary)

    def kill_switch(self, tenant_id: str, enabled: bool) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            self._set_flag(connection, "kill_switch", "true" if enabled else "false")
        return {"tenant_id": TENANT, "enabled": enabled, "mode": "FIXTURE"}

    def kill_switch_state(self) -> bool:
        with self.connection() as connection:
            return self._flag(connection, "kill_switch") == "true"

    def deterministic_snapshot(self, tenant_id: str) -> dict[str, Any]:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            return {
                table: [
                    json.loads(row[0])
                    for row in connection.execute(
                        f"SELECT payload FROM {table} WHERE tenant_id=? ORDER BY payload", (TENANT,)
                    ).fetchall()
                ]
                for table in ("evidence", "cases", "proposals", "approvals", "effects", "receipts", "outcomes")
            }

    def proposal_hash(self, proposal: dict[str, Any]) -> str:
        keys = ("tenant_id", "case_id", "connector", "operation", "target", "before", "after", "reason", "reversible", "approval_ttl_seconds", "idempotency_key")
        return content_hash({key: proposal[key] for key in keys})

    @staticmethod
    def receipt_hash(receipt: dict[str, Any]) -> str:
        keys = (
            "id", "tenant_id", "created_at", "trace_id", "proposal_id", "proposal_hash", "idempotency_key",
            "provider_request_id", "pre_state", "requested_change", "post_state",
            "verified_at", "status",
        )
        return content_hash({key: receipt[key] for key in keys})

    @staticmethod
    def evidence_hash(evidence: dict[str, Any]) -> str:
        return content_hash({key: evidence[key] for key in EVIDENCE_HASH_FIELDS})

    @staticmethod
    def _validate_projection(model: type[Any], payload: dict[str, Any]) -> dict[str, Any]:
        try:
            validated = model.model_validate(payload)
        except ValidationError as exc:
            raise DomainError("PROJECTION_INVALID", f"Stored {model.__name__} failed validation", 500) from exc
        return validated.model_dump(mode="json")

    def _validate_projection_row(
        self,
        model: type[Any],
        payload: dict[str, Any],
        row_tenant_id: str,
        row_id: str,
        *,
        expected_id: str | None = None,
        row_case_id: str | None = None,
        expected_case_id: str | None = None,
    ) -> dict[str, Any]:
        validated = self._validate_projection(model, payload)
        if (
            row_tenant_id != TENANT
            or validated["tenant_id"] != row_tenant_id
            or validated["id"] != row_id
            or validated["trace_id"] != TRACE
            or (expected_id is not None and validated["id"] != expected_id)
            or (row_case_id is not None and validated.get("case_id") != row_case_id)
            or (expected_case_id is not None and validated.get("case_id") != expected_case_id)
        ):
            raise DomainError("PROJECTION_INVALID", f"Stored {model.__name__} failed relational integrity", 500)
        return validated

    def _validated_evidence_row(self, row: sqlite3.Row, expected_id: str) -> dict[str, Any]:
        evidence = self._validate_projection_row(
            EvidenceItem,
            json.loads(row["payload"]),
            row["tenant_id"],
            row["id"],
            expected_id=expected_id,
        )
        if evidence["content_hash"] != self.evidence_hash(evidence):
            raise DomainError(
                "EVIDENCE_HASH_MISMATCH",
                "Stored evidence does not match its canonical content hash",
            )
        return evidence

    def _require_case_evidence_integrity(self, connection: sqlite3.Connection, case_id: str) -> None:
        case_row = connection.execute(
            "SELECT tenant_id,id,payload FROM cases WHERE tenant_id=? AND id=?", (TENANT, case_id)
        ).fetchone()
        if not case_row:
            raise DomainError("CASE_NOT_FOUND", "Fixture case does not exist", 404)
        case = self._validate_projection_row(
            LeakCase,
            json.loads(case_row["payload"]),
            case_row["tenant_id"],
            case_row["id"],
            expected_id=case_id,
        )
        for evidence_id in case["evidence_ids"]:
            evidence_row = connection.execute(
                "SELECT tenant_id,id,payload FROM evidence WHERE tenant_id=? AND id=?",
                (TENANT, evidence_id),
            ).fetchone()
            if not evidence_row:
                raise DomainError("PROJECTION_INVALID", f"Missing evidence projection: {evidence_id}", 500)
            self._validated_evidence_row(evidence_row, evidence_id)

    def _validated_approval(
        self,
        approval: dict[str, Any],
        proposal: dict[str, Any],
        row_tenant_id: str,
        row_id: str,
        row_proposal_id: str,
        row_approved_at: str,
        row_expires_at: str,
    ) -> dict[str, Any]:
        approval = self._validate_projection(ApprovalGrant, approval)
        try:
            expected_expires = format_time(
                parse_time(RESET_CLOCK) + timedelta(seconds=proposal["approval_ttl_seconds"])
            )
        except (TypeError, ValueError) as exc:
            raise DomainError("APPROVAL_INVALID", "Stored approval timestamp is invalid") from exc
        if (
            approval["status"] != "ACTIVE"
            or row_tenant_id != TENANT
            or row_id != f"approval-{proposal['case_id']}"
            or row_proposal_id != proposal["id"]
            or approval["tenant_id"] != row_tenant_id
            or approval["trace_id"] != TRACE
            or approval["id"] != row_id
            or approval["approved_by"] != FIXTURE_APPROVER
            or approval["proposal_id"] != proposal["id"]
            or approval["proposal_hash"] != proposal["proposal_hash"]
            or approval["created_at"] != RESET_CLOCK
            or approval["approved_at"] != RESET_CLOCK
            or approval["created_at"] != approval["approved_at"]
            or approval["approved_at"] != row_approved_at
            or approval["expires_at"] != row_expires_at
            or approval["expires_at"] != expected_expires
        ):
            raise DomainError("APPROVAL_INVALID", "Stored approval provenance check failed")
        return approval

    def _require_active_approval(self, connection: sqlite3.Connection, proposal: dict[str, Any]) -> dict[str, Any]:
        approval_row = connection.execute(
            "SELECT tenant_id,id,proposal_id,approved_at,expires_at,payload FROM approvals WHERE tenant_id=? AND proposal_id=?",
            (TENANT, proposal["id"]),
        ).fetchone()
        if not approval_row:
            raise DomainError("APPROVAL_REQUIRED", "Exact approval is required")
        approval = self._validated_approval(
            json.loads(approval_row["payload"]),
            proposal,
            approval_row["tenant_id"],
            approval_row["id"],
            approval_row["proposal_id"],
            approval_row["approved_at"],
            approval_row["expires_at"],
        )
        current_hash = self.proposal_hash(proposal)
        if approval["proposal_hash"] != proposal["proposal_hash"] or current_hash != proposal["proposal_hash"]:
            raise DomainError("PROPOSAL_HASH_MISMATCH", "Proposal changed after approval")
        if parse_time(self.clock(connection)) >= parse_time(approval["expires_at"]):
            raise DomainError("APPROVAL_EXPIRED", "Fixture approval expired")
        if self._flag(connection, "kill_switch") == "true":
            raise DomainError("KILL_SWITCH_ACTIVE", "Fixture kill switch is active", 423)
        return approval

    @staticmethod
    def _validated_effect_payload(
        payload: dict[str, Any], row_provider_request_id: str, proposal: dict[str, Any]
    ) -> dict[str, Any]:
        try:
            execution = HubSpotExecutionEvidence.model_validate(payload).model_dump(mode="json", exclude_none=True)
        except ValidationError as exc:
            raise DomainError("EFFECT_INVALID", "Stored effect evidence failed validation") from exc
        verification = execution.get("verification")
        if (
            row_provider_request_id != "hubspot-sim-request-001"
            or execution["provider_request_id"] != "hubspot-sim-request-001"
            or execution["provider_request_id"] != row_provider_request_id
            or execution["pre_state"] != proposal["before"]
            or execution["requested_change"] != proposal["after"]
            or (verification is not None and verification["provider_request_id"] != row_provider_request_id)
        ):
            raise DomainError("EFFECT_INVALID", "Stored effect evidence does not match proposal or effect row")
        return execution

    @staticmethod
    def _validated_escalation_effect(
        case_id: str, payload: dict[str, Any], row_provider_request_id: str, row_status: str
    ) -> dict[str, Any]:
        model = InternalInvestigationEffect if case_id == "RL-002" else SlackEscalationEffect
        try:
            effect = model.model_validate(payload).model_dump(mode="json")
        except ValidationError as exc:
            raise DomainError("EFFECT_INVALID", "Stored escalation effect failed validation") from exc
        if row_status != "SIMULATED_INTERNAL_ONLY" or effect["provider_request_id"] != row_provider_request_id:
            raise DomainError("EFFECT_INVALID", "Stored escalation effect does not match its relational row")
        return effect

    def _validated_outcome(
        self,
        payload: dict[str, Any],
        row_tenant_id: str,
        row_id: str,
        row_case_id: str,
        receipt: dict[str, Any] | None,
    ) -> dict[str, Any]:
        outcome = self._validate_projection(OutcomeObservation, payload)
        if receipt is None:
            raise DomainError("OUTCOME_INVALID", "Outcome is not linked to a verified receipt")
        try:
            expected_observed = format_time(parse_time(receipt["verified_at"]) + timedelta(days=7))
        except (TypeError, ValueError) as exc:
            raise DomainError("OUTCOME_INVALID", "Outcome receipt time is invalid") from exc
        if (
            row_tenant_id != TENANT
            or row_id != "outcome-RL-001"
            or row_case_id != "RL-001"
            or outcome["id"] != row_id
            or outcome["tenant_id"] != row_tenant_id
            or outcome["case_id"] != row_case_id
            or outcome["trace_id"] != TRACE
            or outcome["metric"] != "meeting_held"
            or outcome["value"] is not True
            or outcome["source_system"] != "Google Calendar SIMULATOR"
            or outcome["quality"] != "FIXTURE_OBSERVED"
            or outcome["created_at"] != expected_observed
            or outcome["observed_at"] != expected_observed
        ):
            raise DomainError("OUTCOME_INVALID", "Stored outcome does not match the named fixture observation")
        return outcome

    def _validated_receipt(self, receipt: dict[str, Any], proposal: dict[str, Any]) -> dict[str, Any]:
        receipt = self._validate_projection(ExecutionReceipt, receipt)
        expected_verified_at = format_time(parse_time(RESET_CLOCK) + timedelta(minutes=2))
        if (
            receipt["status"] != "VERIFIED"
            or receipt["tenant_id"] != TENANT
            or receipt["trace_id"] != TRACE
            or receipt["id"] != f"receipt-{proposal['case_id']}"
            or receipt["created_at"] != expected_verified_at
            or receipt["verified_at"] != expected_verified_at
            or receipt["created_at"] != receipt["verified_at"]
            or receipt["proposal_id"] != proposal["id"]
            or receipt["proposal_hash"] != proposal["proposal_hash"]
            or receipt["idempotency_key"] != proposal["idempotency_key"]
            or receipt["pre_state"] != proposal["before"]
            or receipt["requested_change"] != proposal["after"]
            or receipt["post_state"] != proposal["after"]
            or receipt["receipt_hash"] != self.receipt_hash(receipt)
        ):
            raise DomainError("RECEIPT_INVALID", "Stored receipt integrity check failed")
        return receipt

    def _validated_receipt_with_effect(
        self,
        connection: sqlite3.Connection,
        receipt: dict[str, Any],
        proposal: dict[str, Any],
    ) -> dict[str, Any]:
        receipt = self._validated_receipt(receipt, proposal)
        receipt_row = connection.execute(
            "SELECT tenant_id,id,proposal_id,proposal_hash FROM receipts WHERE tenant_id=? AND id=?",
            (TENANT, receipt["id"]),
        ).fetchone()
        if (
            not receipt_row
            or receipt_row["tenant_id"] != receipt["tenant_id"]
            or receipt_row["id"] != receipt["id"]
            or receipt_row["proposal_id"] != receipt["proposal_id"]
            or receipt_row["proposal_hash"] != receipt["proposal_hash"]
        ):
            raise DomainError("RECEIPT_INVALID", "Receipt does not match its relational row")
        effect = connection.execute(
            "SELECT provider_request_id,status,payload FROM effects WHERE tenant_id=? AND idempotency_key=?",
            (TENANT, proposal["idempotency_key"]),
        ).fetchone()
        if not effect or effect["status"] != "VERIFIED" or effect["provider_request_id"] != receipt["provider_request_id"]:
            raise DomainError("RECEIPT_INVALID", "Receipt is not linked to one verified effect")
        effect_payload = self._validated_effect_payload(json.loads(effect["payload"]), effect["provider_request_id"], proposal)
        verification = effect_payload.get("verification") or {}
        if (
            effect_payload.get("provider_request_id") != receipt["provider_request_id"]
            or effect_payload.get("pre_state") != receipt["pre_state"]
            or effect_payload.get("requested_change") != receipt["requested_change"]
            or verification.get("provider_request_id") != receipt["provider_request_id"]
            or verification.get("post_state") != receipt["post_state"]
            or verification.get("post_state") != proposal["after"]
            or verification.get("post_state") != effect_payload.get("requested_change")
            or verification.get("matches_requested_change") is not True
        ):
            raise DomainError("RECEIPT_INVALID", "Receipt does not match verified effect evidence")
        return receipt

    def tamper_proposal_for_test(self, tenant_id: str, case_id: str, after: dict[str, Any]) -> None:
        self.require_tenant(tenant_id)
        with self.connection() as connection:
            proposal = self._proposal(connection, case_id)
            proposal["after"] = after
            connection.execute("UPDATE proposals SET payload=? WHERE tenant_id=? AND id=?", (canonical_json(proposal), TENANT, proposal["id"]))

    def set_simulation_mode(self, mode: str) -> None:
        self.simulation_mode = mode

    def advance_clock(self, minutes: int) -> None:
        with self.connection() as connection:
            self._set_flag(connection, "clock", format_time(parse_time(self.clock(connection)) + timedelta(minutes=minutes)))

    def current_clock(self) -> str:
        with self.connection() as connection:
            return self.clock(connection)

    def count(self, table: str) -> int:
        if table not in {"approvals", "effects", "receipts", "outcomes"}:
            raise ValueError(table)
        with self.connection() as connection:
            return connection.execute(f"SELECT COUNT(*) FROM {table} WHERE tenant_id=?", (TENANT,)).fetchone()[0]

    @staticmethod
    def require_tenant(tenant_id: str) -> None:
        if tenant_id != TENANT:
            raise DomainError("WRONG_TENANT", "Fixture tenant does not match", 403)

    def _proposal(self, connection: sqlite3.Connection, case_id: str) -> dict[str, Any]:
        row = connection.execute(
            "SELECT tenant_id,id,case_id,payload FROM proposals WHERE tenant_id=? AND case_id=?", (TENANT, case_id)
        ).fetchone()
        if not row:
            raise DomainError("CASE_NOT_FOUND", "Fixture case does not exist", 404)
        return self._validate_projection_row(
            RepairProposal,
            json.loads(row["payload"]),
            row["tenant_id"],
            row["id"],
            row_case_id=row["case_id"],
            expected_id=f"proposal-{case_id}",
            expected_case_id=case_id,
        )

    def _set_case_status(self, connection: sqlite3.Connection, case_id: str, status: str) -> None:
        row = connection.execute("SELECT tenant_id,id,payload FROM cases WHERE tenant_id=? AND id=?", (TENANT, case_id)).fetchone()
        if not row:
            raise DomainError("CASE_NOT_FOUND", "Fixture case does not exist", 404)
        payload = self._validate_projection_row(
            LeakCase, json.loads(row["payload"]), row["tenant_id"], row["id"], expected_id=case_id
        )
        payload["status"] = status
        connection.execute("UPDATE cases SET payload=? WHERE tenant_id=? AND id=?", (canonical_json(payload), TENANT, case_id))

    def _set_proposal_status(self, connection: sqlite3.Connection, proposal: dict[str, Any], status: str) -> None:
        proposal["status"] = status
        connection.execute("UPDATE proposals SET payload=? WHERE tenant_id=? AND id=?", (canonical_json(proposal), TENANT, proposal["id"]))

    def _connector_object(self, connection: sqlite3.Connection, connector: str, object_id: str) -> dict[str, Any]:
        row = connection.execute("SELECT payload FROM connector_state WHERE tenant_id=? AND connector=? AND object_id=?", (TENANT, connector, object_id)).fetchone()
        return json.loads(row[0])

    def _set_connector_object(self, connection: sqlite3.Connection, connector: str, object_id: str, payload: dict[str, Any]) -> None:
        connection.execute("UPDATE connector_state SET payload=? WHERE tenant_id=? AND connector=? AND object_id=?", (canonical_json(payload), TENANT, connector, object_id))

    @staticmethod
    def _flag(connection: sqlite3.Connection, key: str) -> str:
        return connection.execute("SELECT value FROM system_flags WHERE tenant_id=? AND key=?", (TENANT, key)).fetchone()[0]

    @staticmethod
    def _set_flag(connection: sqlite3.Connection, key: str, value: str) -> None:
        connection.execute("UPDATE system_flags SET value=? WHERE tenant_id=? AND key=?", (value, TENANT, key))

    @staticmethod
    def clock(connection: sqlite3.Connection) -> str:
        return Store._flag(connection, "clock")


def _fixture_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate key: {key}")
        result[key] = value
    return result


def load_fixture_inputs(fixture_dir: Path = FIXTURE_DIR) -> dict[str, dict[str, Any]]:
    try:
        paths = sorted(fixture_dir.glob("*.json"))
        raw = [json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=_fixture_object) for path in paths]
        identifiers = [payload["id"] for payload in raw]
        if len(identifiers) != 3 or set(identifiers) != set(FIXTURE_MODELS):
            raise ValueError("expected exactly one RL-001, RL-002, and RL-003")
        fixtures = {
            identifier: FIXTURE_MODELS[identifier].model_validate(payload).model_dump(mode="json")
            for identifier, payload in zip(identifiers, raw, strict=True)
        }
        if fixtures["RL-003"]["allowed_actions"] != ["INTERNAL_TASK", "SLACK_SIMULATOR_ESCALATION"]:
            raise ValueError("RL-003 action allowlist mismatch")
        return fixtures
    except (KeyError, TypeError, ValueError, ValidationError) as exc:
        raise RuntimeError(f"FIXTURE_ORACLE_INVALID: {exc}") from exc


def build_fixture_oracle(fixture_dir: Path = FIXTURE_DIR) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    fixtures = load_fixture_inputs(fixture_dir)
    rl1, rl2, rl3 = fixtures["RL-001"], fixtures["RL-002"], fixtures["RL-003"]
    raw_evidence = [
        ("ev-001-form", "Webflow SIMULATOR", "form_submission", rl1["form_object"], "2026-01-15T10:00:00.000000Z", "qualified", rl1["qualified"]),
        ("ev-001-owner", "HubSpot SIMULATOR", "contact", rl1["crm_object"], "2026-01-15T10:01:00.000000Z", "owner", rl1["owner_before"]),
        ("ev-001-route", "Fixture rulebook", "routing_rule", "route-west", "2026-01-15T10:02:00.000000Z", f"{rl1['region']}_owner", rl1["expected_owner"]),
        ("ev-002-form", "Webflow SIMULATOR", "form_submission", rl2["form_object"], "2026-01-15T10:10:00.000000Z", "qualified", rl2["qualified"]),
        ("ev-002-crm", "HubSpot SIMULATOR", "contact_lookup", rl2["subject_id"], "2026-01-15T10:11:00.000000Z", "matching_record", rl2["crm_object"] is not None),
        ("ev-003-form", "Webflow SIMULATOR", "form_submission", rl3["form_object"], "2026-01-15T09:00:00.000000Z", "qualified", rl3["qualified"]),
        ("ev-003-owner", "HubSpot SIMULATOR", "contact", rl3["crm_object"], "2026-01-15T09:01:00.000000Z", "owner", rl3["owner"]),
        ("ev-003-activity", "HubSpot SIMULATOR", "sales_activity", rl3["crm_object"], "2026-01-15T11:00:00.000000Z", "valid_activity_within_60m", rl3["elapsed_without_valid_activity_minutes"] <= 60),
    ]
    evidence = []
    for identifier, source, object_type, object_id, observed, predicate, value in raw_evidence:
        item = {**base(identifier), "source_system": source, "source_object_type": object_type, "source_object_id": object_id, "observed_at": observed, "predicate": predicate, "value": value}
        item["content_hash"] = Store.evidence_hash(item)
        evidence.append(item)

    cases = [
        {**base("RL-001"), "case_type": rl1["case_type"], "subject_id": rl1["subject_id"], "title": "Qualified lead has no CRM owner", "summary": f"A qualified {rl1['region']} lead is present in HubSpot without the required owner.", "reason_code": rl1["case_type"], "evidence_ids": ["ev-001-form", "ev-001-owner", "ev-001-route"], "counterevidence": [], "exposure_min": rl1["exposure"]["min"], "exposure_max": rl1["exposure"]["max"], "currency": rl1["exposure"]["currency"], "status": "AWAITING_APPROVAL", "priority": "CRITICAL"},
        {**base("RL-002"), "case_type": rl2["case_type"], "subject_id": rl2["subject_id"], "title": "Qualified form is missing from CRM", "summary": "A qualified Webflow submission has no matching HubSpot record.", "reason_code": rl2["case_type"], "evidence_ids": ["ev-002-form", "ev-002-crm"], "counterevidence": ["A CRM record is absent, so identity and merge safety are unproven"], "exposure_min": rl2["exposure"]["min"], "exposure_max": rl2["exposure"]["max"], "currency": rl2["exposure"]["currency"], "status": "BLOCKED", "priority": "HIGH"},
        {**base("RL-003"), "case_type": rl3["case_type"], "subject_id": rl3["subject_id"], "title": "Qualified lead breached the sales SLA", "summary": "The lead has a valid owner but no valid activity within the 60-minute SLA.", "reason_code": rl3["case_type"], "evidence_ids": ["ev-003-form", "ev-003-owner", "ev-003-activity"], "counterevidence": ["Outward outreach consent is unknown"], "exposure_min": rl3["exposure"]["min"], "exposure_max": rl3["exposure"]["max"], "currency": rl3["exposure"]["currency"], "status": "BLOCKED", "priority": "HIGH"},
    ]
    proposals = []
    definitions = [
        ("proposal-RL-001", "RL-001", "HubSpot SIMULATOR", "ASSIGN_OWNER", {"object_type": "contact", "object_id": rl1["crm_object"], "field": "owner"}, {"owner": rl1["owner_before"]}, {"owner": rl1["expected_owner"]}, f"Deterministic routing rule maps region {rl1['region']} to {rl1['expected_owner']}", True, "rapid-01:tenant-demo-001:RL-001:assign-owner", "AWAITING_APPROVAL"),
        ("proposal-RL-002", "RL-002", "Internal Task SIMULATOR", rl2["allowed_action"], {"subject_id": rl2["subject_id"]}, {}, {"task": "Investigate missing CRM record"}, "Missing identity evidence forbids blind CRM creation", True, "rapid-01:tenant-demo-001:RL-002:investigate", "BLOCKED"),
        ("proposal-RL-003", "RL-003", "Slack SIMULATOR", "INTERNAL_ESCALATION", {"subject_id": rl3["subject_id"]}, {"activity_within_sla": False}, {"internal_task": True, "slack_alert": True, "outward_contact": rl3["outward_contact_allowed"]}, "SLA breach permits internal escalation only because consent is unknown", True, "rapid-01:tenant-demo-001:RL-003:internal-escalation", "BLOCKED"),
    ]
    for identifier, case_id, connector, operation, target, before, after, reason, reversible, key, status in definitions:
        proposal = {**base(identifier), "case_id": case_id, "connector": connector, "operation": operation, "target": target, "before": before, "after": after, "reason": reason, "reversible": reversible, "approval_ttl_seconds": 900, "idempotency_key": key, "status": status}
        proposal["proposal_hash"] = content_hash({k: proposal[k] for k in ("tenant_id", "case_id", "connector", "operation", "target", "before", "after", "reason", "reversible", "approval_ttl_seconds", "idempotency_key")})
        proposals.append(proposal)
    return evidence, cases, proposals
