from __future__ import annotations

import asyncio
import json
import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request

from revenue_leak_demo.api import InvalidJsonPayload, create_app, read_bounded_json_body
from revenue_leak_demo.connectors import SIMULATORS, SimulatorOperationDenied
from revenue_leak_demo.models import (
    ApprovalGrant,
    EvidenceItem,
    ExecutionReceipt,
    LeakCase,
    OutcomeObservation,
    RepairProposal,
    ValueSummary,
)
from revenue_leak_demo.store import Store, build_fixture_oracle, load_fixture_inputs

TENANT = "tenant-demo-001"


@pytest.fixture()
def store(tmp_path):
    return Store(tmp_path / "demo.sqlite3")


@pytest.fixture()
def client(store):
    with TestClient(create_app(store=store)) as test_client:
        yield test_client


def post(client, path, body=None):
    return client.post(path, json=body or {"tenant_id": TENANT})


def error_code(response):
    return response.json()["detail"]["code"]


def test_reset_and_run_are_deterministic_and_initially_empty(client, store):
    assert post(client, "/api/demo/reset").status_code == 200
    first = post(client, "/api/demo/run").json()
    first_snapshot = store.deterministic_snapshot(TENANT)
    assert first["case_count"] == 3
    assert first["executable_count"] == 1
    assert first["escalation_count"] == 2
    assert first["counters"] == {"approvals": 0, "effects": 0, "receipts": 0, "outcomes": 0}

    post(client, "/api/demo/reset")
    second = post(client, "/api/demo/run").json()
    assert second == first
    assert store.deterministic_snapshot(TENANT) == first_snapshot


def test_reset_is_tenant_scoped_and_preserves_foreign_rows(store):
    with store.connection() as connection:
        connection.execute(
            "INSERT INTO system_flags (tenant_id,key,value) VALUES (?,?,?)",
            ("tenant-other", "sentinel", "keep"),
        )
    store.reset(TENANT)
    with store.connection() as connection:
        row = connection.execute(
            "SELECT value FROM system_flags WHERE tenant_id=? AND key=?",
            ("tenant-other", "sentinel"),
        ).fetchone()
    assert row is not None and row[0] == "keep"


def test_fixture_json_is_runtime_oracle_source(tmp_path):
    source = Path(__file__).resolve().parents[3] / "fixtures" / "demo"
    fixture_dir = tmp_path / "demo"
    fixture_dir.mkdir()
    for path in source.glob("*.json"):
        fixture_dir.joinpath(path.name).write_bytes(path.read_bytes())
    rl1_path = fixture_dir / "rl-001-invalid-owner.json"
    rl1 = json.loads(rl1_path.read_text())
    rl1["expected_owner"] = "AE-North"
    rl1_path.write_text(json.dumps(rl1))
    _, cases, proposals = build_fixture_oracle(fixture_dir)
    assert {case["id"] for case in cases} == {"RL-001", "RL-002", "RL-003"}
    assert next(item for item in proposals if item["case_id"] == "RL-001")["after"] == {"owner": "AE-North"}


def test_persisted_case_projection_is_exact_and_ui_fields_are_computed(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    with store.connection() as connection:
        payload = __import__("json").loads(
            connection.execute(
                "SELECT payload FROM cases WHERE tenant_id=? AND id='RL-001'", (TENANT,)
            ).fetchone()[0]
        )
    validated = LeakCase.model_validate(payload)
    assert validated.id == "RL-001"
    assert set(payload) == {
        "id", "tenant_id", "created_at", "trace_id", "case_type", "subject_id",
        "title", "summary", "reason_code", "evidence_ids", "counterevidence",
        "exposure_min", "exposure_max", "currency", "status", "priority",
    }
    detail = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    assert detail["action_class"] == "EXECUTABLE_REPAIR"
    assert "stored HubSpot SIMULATOR owner assignment" in detail["boundary"]


@pytest.mark.parametrize(
    ("field", "tampered_value"),
    [
        ("source_system", "Attacker SIMULATOR"),
        ("source_object_type", "attacker_record"),
        ("source_object_id", "attacker-object-001"),
        ("observed_at", "2026-01-15T10:03:00.000000Z"),
        ("predicate", "attacker_owner"),
        ("value", "ATTACKER-CONTROLLED-OWNER"),
    ],
)
def test_each_hashed_evidence_field_is_recomputed_before_display(client, store, field, tampered_value):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    with store.connection() as connection:
        row = connection.execute(
            "SELECT payload FROM evidence WHERE tenant_id=? AND id='ev-001-owner'", (TENANT,)
        ).fetchone()
        payload = json.loads(row[0])
        original_hash = payload["content_hash"]
        payload[field] = tampered_value
        assert payload["content_hash"] == original_hash
        connection.execute(
            "UPDATE evidence SET payload=? WHERE tenant_id=? AND id='ev-001-owner'",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )

    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 409
    assert error_code(response) == "EVIDENCE_HASH_MISMATCH"
    assert store.count("approvals") == 0
    assert store.count("effects") == 0


def test_valid_schema_evidence_mutation_blocks_approval_and_execution_without_effect(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    with store.connection() as connection:
        row = connection.execute(
            "SELECT payload FROM evidence WHERE tenant_id=? AND id='ev-001-owner'", (TENANT,)
        ).fetchone()
        payload = json.loads(row[0])
        payload["value"] = "ATTACKER-CONTROLLED-OWNER"
        connection.execute(
            "UPDATE evidence SET payload=? WHERE tenant_id=? AND id='ev-001-owner'",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )

    approval = post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT,
        "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    execution = post(client, "/api/cases/RL-001/execute")
    assert approval.status_code == 409 and error_code(approval) == "EVIDENCE_HASH_MISMATCH"
    assert execution.status_code == 409 and error_code(execution) == "EVIDENCE_HASH_MISMATCH"
    assert store.count("approvals") == 0
    assert store.count("effects") == 0
    assert store.count("receipts") == 0


def test_fixture_inputs_reject_unsafe_or_ambiguous_values(tmp_path):
    source = Path(__file__).resolve().parents[3] / "fixtures" / "demo"

    def copied(name: str) -> Path:
        directory = tmp_path / name
        directory.mkdir()
        for path in source.glob("*.json"):
            directory.joinpath(path.name).write_bytes(path.read_bytes())
        return directory

    unsafe_crm = copied("unsafe-crm")
    path = unsafe_crm / "rl-002-missing-crm.json"
    payload = json.loads(path.read_text())
    payload["crm_create_allowed"] = True
    path.write_text(json.dumps(payload))
    with pytest.raises(RuntimeError, match="FIXTURE_ORACLE_INVALID"):
        load_fixture_inputs(unsafe_crm)

    unsafe_outward = copied("unsafe-outward")
    path = unsafe_outward / "rl-003-sla-breach.json"
    payload = json.loads(path.read_text())
    payload["outward_contact_allowed"] = True
    path.write_text(json.dumps(payload))
    with pytest.raises(RuntimeError, match="FIXTURE_ORACLE_INVALID"):
        load_fixture_inputs(unsafe_outward)

    malformed_money = copied("malformed-money")
    path = malformed_money / "rl-001-invalid-owner.json"
    payload = json.loads(path.read_text())
    payload["exposure"]["min"] = "not-money"
    path.write_text(json.dumps(payload))
    with pytest.raises(RuntimeError, match="FIXTURE_ORACLE_INVALID"):
        load_fixture_inputs(malformed_money)

    empty_owner = copied("empty-owner")
    path = empty_owner / "rl-003-sla-breach.json"
    payload = json.loads(path.read_text())
    payload["owner"] = "   "
    path.write_text(json.dumps(payload))
    with pytest.raises(RuntimeError, match="FIXTURE_ORACLE_INVALID"):
        load_fixture_inputs(empty_owner)

    duplicate = copied("duplicate-json")
    path = duplicate / "rl-001-invalid-owner.json"
    path.write_text(path.read_text().replace('"tenant_id": "tenant-demo-001",', '"tenant_id": "tenant-other", "tenant_id": "tenant-demo-001",'))
    with pytest.raises(RuntimeError, match="FIXTURE_ORACLE_INVALID"):
        load_fixture_inputs(duplicate)

    extra_file = copied("extra-file")
    extra_file.joinpath("notes.json").write_bytes(extra_file.joinpath("rl-001-invalid-owner.json").read_bytes())
    with pytest.raises(RuntimeError, match="FIXTURE_ORACLE_INVALID"):
        load_fixture_inputs(extra_file)


def test_schema_v4_migrates_disposable_pre_v4_state_and_installs_foreign_keys(tmp_path):
    database = tmp_path / "legacy.sqlite3"
    connection = sqlite3.connect(database)
    connection.executescript(
        """
        CREATE TABLE cases (tenant_id TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (tenant_id,id));
        INSERT INTO cases VALUES ('tenant-demo-001','legacy','{}');
        PRAGMA user_version = 0;
        """
    )
    connection.commit()
    connection.close()

    migrated = Store(database)
    with migrated.connection() as connection:
        assert connection.execute("PRAGMA user_version").fetchone()[0] == 4
        assert connection.execute("SELECT COUNT(*) FROM cases").fetchone()[0] == 0
        for table in ("proposals", "approvals", "receipts", "outcomes"):
            assert connection.execute(f"PRAGMA foreign_key_list({table})").fetchall()


def test_all_seven_public_projections_validate_on_real_journey(client):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    detail = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    LeakCase.model_validate({key: detail[key] for key in LeakCase.model_fields})
    EvidenceItem.model_validate(detail["evidence"][0])
    RepairProposal.model_validate(detail["proposal"])
    approval = post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT,
        "expected_proposal_hash": detail["proposal"]["proposal_hash"],
    }).json()
    ApprovalGrant.model_validate(approval)
    receipt = post(client, "/api/cases/RL-001/execute").json()
    ExecutionReceipt.model_validate(receipt)
    outcome = post(client, "/api/demo/advance-outcome", {
        "tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"
    }).json()
    OutcomeObservation.model_validate(outcome)
    summary = client.get(f"/api/cases/RL-001/value-summary?tenant_id={TENANT}").json()
    ValueSummary.model_validate(summary)


def test_health_and_five_simulators_report_zero_external_effects(client):
    post(client, "/api/demo/reset")
    health = client.get("/api/health").json()
    assert health["mode"] == "FIXTURE"
    assert health["external_effect_counters"] == {
        "provider_accounts": 0,
        "network_calls": 0,
        "external_reads": 0,
        "external_writes": 0,
        "external_sends": 0,
        "spend": 0,
        "money_movement": 0,
        "deployments": 0,
    }
    connectors = client.get("/api/connectors").json()
    assert [item["name"] for item in connectors] == ["Webflow", "HubSpot", "Slack", "Google Calendar", "Stripe"]
    assert all(item["kind"] == "SIMULATOR" and item["status"] == "HEALTHY" for item in connectors)


def test_all_five_simulators_implement_connector_boundary():
    assert [simulator.name for simulator in SIMULATORS] == ["Webflow", "HubSpot", "Slack", "Google Calendar", "Stripe"]
    for simulator in SIMULATORS:
        assert simulator.health()["network"] == "DISABLED"
        for method in ("read", "plan", "execute", "verify"):
            assert callable(getattr(simulator, method, None)), f"{simulator.name} missing {method}"
    unsafe = {"operation": "EXTERNAL_SEND", "after": {"outward_contact": True}, "target": {}}
    for simulator in SIMULATORS:
        with pytest.raises(SimulatorOperationDenied):
            simulator.execute(unsafe, "denied-request")


def test_wrong_tenant_cannot_read_or_mutate(client):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    assert error_code(client.get("/api/cases?tenant_id=tenant-other")) == "WRONG_TENANT"
    detail = client.get("/api/cases/RL-001?tenant_id=tenant-other")
    assert detail.status_code == 403 and error_code(detail) == "WRONG_TENANT"
    approve = post(client, "/api/cases/RL-001/approve", {"tenant_id": "tenant-other", "expected_proposal_hash": "x"})
    assert approve.status_code == 403 and error_code(approve) == "WRONG_TENANT"
    execute = post(client, "/api/cases/RL-001/execute", {"tenant_id": "tenant-other"})
    assert execute.status_code == 403 and error_code(execute) == "WRONG_TENANT"


def test_rl001_requires_exact_unexpired_approval_and_executes_once(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    proposal_hash = case["proposal"]["proposal_hash"]

    denied = post(client, "/api/cases/RL-001/execute")
    assert denied.status_code == 409 and error_code(denied) == "APPROVAL_REQUIRED"
    assert store.count("effects") == 0

    bad_actor = post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT,
        "expected_proposal_hash": proposal_hash,
        "approved_by": "untrusted-actor",
    })
    assert bad_actor.status_code == 422
    assert store.count("approvals") == 0

    mismatch = post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": "bad"})
    assert mismatch.status_code == 409 and error_code(mismatch) == "PROPOSAL_HASH_MISMATCH"

    approval = post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": proposal_hash})
    assert approval.status_code == 200
    assert approval.json()["status"] == "ACTIVE"
    assert store.count("approvals") == 1

    first = post(client, "/api/cases/RL-001/execute")
    second = post(client, "/api/cases/RL-001/execute")
    assert first.status_code == 200
    assert first.json() == second.json()
    assert first.json()["post_state"] == {"owner": "AE-West"}
    assert first.json()["status"] == "VERIFIED"
    assert store.count("effects") == 1
    assert store.count("receipts") == 1
    with store.connection() as connection:
        effect = json.loads(connection.execute(
            "SELECT payload FROM effects WHERE tenant_id=?", (TENANT,)
        ).fetchone()[0])
    assert effect["interface"] == "HubSpotSimulator.execute"
    assert effect["verification"]["interface"] == "HubSpotSimulator.verify"
    assert effect["verification"]["matches_requested_change"] is True


def test_duplicate_approval_is_sequentially_and_concurrently_idempotent(client, store):
    def approval_body():
        case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
        return {"tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"]}

    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    body = approval_body()
    first = post(client, "/api/cases/RL-001/approve", body)
    clock_after_first = store.current_clock()
    second = post(client, "/api/cases/RL-001/approve", body)
    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    assert store.current_clock() == clock_after_first
    assert store.count("approvals") == 1
    assert post(client, "/api/cases/RL-001/execute").status_code == 200

    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    body = approval_body()
    barrier = threading.Barrier(2)

    def approve_once():
        barrier.wait()
        return post(client, "/api/cases/RL-001/approve", body)

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = [future.result() for future in [executor.submit(approve_once), executor.submit(approve_once)]]
    assert [response.status_code for response in responses] == [200, 200]
    assert responses[0].json() == responses[1].json()
    assert store.count("approvals") == 1
    assert post(client, "/api/cases/RL-001/execute").status_code == 200


def test_tampered_server_approval_principal_fails_closed(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM approvals WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload["approved_by"] = "forged-principal"
        connection.execute("UPDATE approvals SET payload=? WHERE tenant_id=?", (
            json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT,
        ))
    response = post(client, "/api/cases/RL-001/execute")
    assert response.status_code == 409 and error_code(response) == "APPROVAL_INVALID"
    assert store.count("effects") == 0


def test_tampered_approval_tenant_or_expiry_cannot_extend_grant(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM approvals WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload["tenant_id"] = "tenant-forged"
        payload["expires_at"] = "2099-01-01T00:00:00.000000Z"
        connection.execute(
            "UPDATE approvals SET payload=? WHERE tenant_id=?",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    store.advance_clock(20)
    response = post(client, "/api/cases/RL-001/execute")
    assert response.status_code == 409 and error_code(response) == "APPROVAL_INVALID"
    assert store.count("effects") == 0

    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    future_approved = "2099-01-01T00:00:00.000000Z"
    future_expires = "2099-01-01T00:15:00.000000Z"
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM approvals WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload.update({
            "id": "forged-row-approval-id",
            "created_at": future_approved,
            "approved_at": future_approved,
            "expires_at": future_expires,
        })
        connection.execute(
            "UPDATE approvals SET id=?,approved_at=?,expires_at=?,payload=? WHERE tenant_id=?",
            ("forged-row-approval-id", future_approved, future_expires, json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    coordinated = post(client, "/api/cases/RL-001/execute")
    assert coordinated.status_code == 409 and error_code(coordinated) == "APPROVAL_INVALID"
    assert store.count("effects") == 0


def test_concurrent_duplicate_execution_returns_one_receipt(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    approval = post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT,
        "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    assert approval.status_code == 200
    barrier = threading.Barrier(2)

    def execute_once() -> dict:
        barrier.wait()
        return store.execute(TENANT, "RL-001")

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = list(pool.map(lambda _: execute_once(), range(2)))
    assert first == second
    assert store.count("effects") == 1
    assert store.count("receipts") == 1


def test_changed_proposal_invalidates_old_approval(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"]})
    store.tamper_proposal_for_test(TENANT, "RL-001", {"owner": "AE-East"})
    response = post(client, "/api/cases/RL-001/execute")
    assert response.status_code == 409
    assert error_code(response) == "PROPOSAL_HASH_MISMATCH"
    assert store.count("effects") == 0


def test_stale_approval_fails_closed(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"]})
    store.advance_clock(minutes=16)
    response = post(client, "/api/cases/RL-001/execute")
    assert response.status_code == 409 and error_code(response) == "APPROVAL_EXPIRED"
    assert store.count("effects") == 0


def test_kill_switch_blocks_approved_effect(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"]})
    enabled = post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": True})
    assert enabled.json()["enabled"] is True
    denied = post(client, "/api/cases/RL-001/execute")
    assert denied.status_code == 423 and error_code(denied) == "KILL_SWITCH_ACTIVE"
    internal_denied = post(client, "/api/cases/RL-003/escalate")
    assert internal_denied.status_code == 423 and error_code(internal_denied) == "KILL_SWITCH_ACTIVE"
    assert store.count("effects") == 0


def test_kill_switch_rejects_coercible_non_booleans_without_changing_state(client):
    post(client, "/api/demo/reset")
    for value in ("false", "true", 0, 1):
        response = post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": value})
        assert response.status_code == 422
        assert client.get("/api/health").json()["kill_switch"] is False

    assert post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": True}).status_code == 200
    for value in ("false", "true", 0, 1):
        response = post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": value})
        assert response.status_code == 422
        assert client.get("/api/health").json()["kill_switch"] is True
    assert post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": False}).status_code == 200


def test_escalation_cases_refuse_prohibited_actions(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    rl2 = client.get(f"/api/cases/RL-002?tenant_id={TENANT}").json()
    rl3 = client.get(f"/api/cases/RL-003?tenant_id={TENANT}").json()
    assert rl2["action_class"] == "ESCALATION_ONLY"
    assert "CRM record creation is not available" in rl2["boundary"]
    assert rl3["action_class"] == "ESCALATION_ONLY"
    assert rl3["counterevidence"] == ["Outward outreach consent is unknown"]
    for case_id in ("RL-002", "RL-003"):
        response = post(client, f"/api/cases/{case_id}/execute")
        assert response.status_code == 409 and error_code(response) == "CASE_NOT_EXECUTABLE"
    outward = post(client, "/api/cases/RL-003/escalate", {"tenant_id": TENANT, "channel": "email"})
    assert outward.status_code == 422
    assert store.count("effects") == 0


def test_internal_escalations_are_idempotent_and_never_outward(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    rl2 = post(client, "/api/cases/RL-002/escalate")
    assert rl2.status_code == 200
    assert rl2.json()["internal_task"] is True
    assert rl2.json()["crm_created"] is False
    rl3_first = post(client, "/api/cases/RL-003/escalate")
    rl3_second = post(client, "/api/cases/RL-003/escalate")
    assert rl3_first.status_code == 200
    assert rl3_first.json() == rl3_second.json()
    assert rl3_first.json()["internal_task"] is True
    assert rl3_first.json()["slack_simulator_alert"] is True
    assert rl3_first.json()["outward_contact"] is False
    assert store.count("effects") == 2
    with store.connection() as connection:
        effect = json.loads(connection.execute(
            "SELECT payload FROM effects WHERE tenant_id=? AND idempotency_key LIKE ?",
            (TENANT, "%internal-escalation"),
        ).fetchone()[0])
    assert effect["interface"] == "SlackSimulator.execute"
    assert effect["verification"]["interface"] == "SlackSimulator.verify"
    effect["outward_contact"] = True
    with store.connection() as connection:
        connection.execute(
            "UPDATE effects SET payload=? WHERE tenant_id=? AND idempotency_key LIKE ?",
            (json.dumps(effect, sort_keys=True, separators=(",", ":")), TENANT, "%internal-escalation"),
        )
    corrupted = post(client, "/api/cases/RL-003/escalate")
    assert corrupted.status_code == 409 and error_code(corrupted) == "EFFECT_INVALID"


def test_internal_escalations_are_concurrently_idempotent(client, store):
    for case_id in ("RL-002", "RL-003"):
        post(client, "/api/demo/reset")
        post(client, "/api/demo/run")
        barrier = threading.Barrier(2)

        def escalate_once():
            barrier.wait()
            return post(client, f"/api/cases/{case_id}/escalate")

        with ThreadPoolExecutor(max_workers=2) as executor:
            responses = [future.result() for future in [executor.submit(escalate_once), executor.submit(escalate_once)]]
        assert [response.status_code for response in responses] == [200, 200]
        assert responses[0].json() == responses[1].json()
        assert store.count("effects") == 1


def test_ambiguous_verification_reconciles_without_duplicate(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"]})
    store.set_simulation_mode("AMBIGUOUS")
    first = post(client, "/api/cases/RL-001/execute")
    second = post(client, "/api/cases/RL-001/execute")
    assert first.status_code == 409 and error_code(first) == "RECONCILIATION_REQUIRED"
    assert second.status_code == 409 and error_code(second) == "RECONCILIATION_REQUIRED"
    assert store.count("effects") == 1
    assert store.count("receipts") == 0
    reconciled = post(client, "/api/cases/RL-001/reconcile")
    assert reconciled.status_code == 200
    assert reconciled.json()["status"] == "VERIFIED"
    replay = post(client, "/api/cases/RL-001/execute")
    assert replay.status_code == 200 and replay.json() == reconciled.json()
    assert store.count("effects") == 1
    assert store.count("receipts") == 1


def test_outcome_and_value_separate_recovery_from_revenue(client):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"]})
    post(client, "/api/cases/RL-001/execute")

    before = client.get(f"/api/cases/RL-001/value-summary?tenant_id={TENANT}").json()
    assert before["verified_workflow_recovery"] is True
    assert before["pipeline_observed"] is False
    assert before["attributed_revenue"] is None
    assert before["attributed_revenue_status"] == "PENDING"

    advanced = post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    assert advanced.status_code == 200 and advanced.json()["metric"] == "meeting_held"
    after = client.get(f"/api/cases/RL-001/value-summary?tenant_id={TENANT}").json()
    assert after["pipeline_observed"] is True
    assert after["attributed_revenue"] is None
    assert after["attributed_revenue_status"] == "PENDING"


def test_outcome_unavailable_before_verified_receipt(client):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    response = post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    assert response.status_code == 409 and error_code(response) == "OUTCOME_NOT_AVAILABLE"


def test_coherent_receipt_and_effect_forgery_cannot_escape_proposal_binding(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    receipt = post(client, "/api/cases/RL-001/execute").json()
    forged_pre = {"owner": "FORGED-PRE"}
    forged_change = {"owner": "FORGED"}
    receipt["pre_state"] = forged_pre
    receipt["requested_change"] = forged_change
    receipt["post_state"] = forged_change
    receipt["receipt_hash"] = store.receipt_hash(receipt)
    with store.connection() as connection:
        effect_row = connection.execute("SELECT payload FROM effects WHERE tenant_id=?", (TENANT,)).fetchone()
        effect = json.loads(effect_row[0])
        effect["pre_state"] = forged_pre
        effect["requested_change"] = forged_change
        effect["verification"]["post_state"] = forged_change
        connection.execute("UPDATE effects SET payload=? WHERE tenant_id=?", (json.dumps(effect, sort_keys=True, separators=(",", ":")), TENANT))
        connection.execute("UPDATE receipts SET payload=? WHERE tenant_id=?", (json.dumps(receipt, sort_keys=True, separators=(",", ":")), TENANT))
    response = client.get(f"/api/cases/RL-001/receipt?tenant_id={TENANT}")
    assert response.status_code == 409 and error_code(response) == "RECEIPT_INVALID"
    outcome = post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    assert outcome.status_code == 409 and error_code(outcome) == "RECEIPT_INVALID"


def test_forged_verified_post_state_cannot_trust_boolean_match_claim(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    receipt = post(client, "/api/cases/RL-001/execute").json()
    forged_post = {"owner": "FORGED-POST"}
    receipt["post_state"] = forged_post
    receipt["receipt_hash"] = store.receipt_hash(receipt)
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM effects WHERE tenant_id=?", (TENANT,)).fetchone()
        effect = json.loads(row[0])
        effect["verification"]["post_state"] = forged_post
        effect["verification"]["matches_requested_change"] = True
        connection.execute("UPDATE effects SET payload=? WHERE tenant_id=?", (json.dumps(effect, sort_keys=True, separators=(",", ":")), TENANT))
        connection.execute("UPDATE receipts SET payload=? WHERE tenant_id=?", (json.dumps(receipt, sort_keys=True, separators=(",", ":")), TENANT))
    response = client.get(f"/api/cases/RL-001/receipt?tenant_id={TENANT}")
    assert response.status_code == 409 and error_code(response) == "RECEIPT_INVALID"
    outcome = post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    assert outcome.status_code == 409 and error_code(outcome) == "RECEIPT_INVALID"


def test_existing_outcome_replay_revalidates_persisted_projection(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    assert post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"}).status_code == 200
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM outcomes WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload["unexpected"] = "corruption"
        connection.execute(
            "UPDATE outcomes SET payload=? WHERE tenant_id=?",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    replay = post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    assert replay.status_code == 500 and error_code(replay) == "PROJECTION_INVALID"


def test_schema_valid_outcome_corruption_fails_semantic_and_relational_checks(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM outcomes WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload.update({
            "id": "forged-outcome",
            "tenant_id": "tenant-other",
            "case_id": "RL-999",
            "metric": "forged_metric",
            "value": False,
            "source_system": "forged-source",
            "quality": "forged-quality",
        })
        connection.execute(
            "UPDATE outcomes SET id=?,payload=? WHERE tenant_id=?",
            ("forged-outcome", json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    replay = post(client, "/api/demo/advance-outcome", {"tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"})
    assert replay.status_code == 409 and error_code(replay) == "OUTCOME_INVALID"
    case_response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert case_response.status_code == 409 and error_code(case_response) == "OUTCOME_INVALID"


def test_reconciliation_revalidates_exact_approval_and_kill_switch(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    store.simulation_mode = "AMBIGUOUS"
    assert error_code(post(client, "/api/cases/RL-001/execute")) == "RECONCILIATION_REQUIRED"
    store.tamper_proposal_for_test(TENANT, "RL-001", {"owner": "AE-East"})
    rejected = post(client, "/api/cases/RL-001/reconcile")
    assert rejected.status_code == 409 and error_code(rejected) == "PROPOSAL_HASH_MISMATCH"
    assert store.count("receipts") == 0

    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    store.simulation_mode = "AMBIGUOUS"
    assert error_code(post(client, "/api/cases/RL-001/execute")) == "RECONCILIATION_REQUIRED"
    post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": True})
    blocked = post(client, "/api/cases/RL-001/reconcile")
    assert blocked.status_code == 423 and error_code(blocked) == "KILL_SWITCH_ACTIVE"
    assert store.count("receipts") == 0


def test_reconciliation_rejects_corrupted_effect_evidence_before_receipt(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    store.simulation_mode = "AMBIGUOUS"
    assert error_code(post(client, "/api/cases/RL-001/execute")) == "RECONCILIATION_REQUIRED"
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM effects WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload.update({
            "provider_request_id": "forged-provider",
            "pre_state": {"owner": "FORGED-PRE"},
            "requested_change": {"owner": "FORGED-REQUEST"},
        })
        connection.execute(
            "UPDATE effects SET payload=? WHERE tenant_id=?",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    response = post(client, "/api/cases/RL-001/reconcile")
    assert response.status_code == 409 and error_code(response) == "EFFECT_INVALID"
    assert store.count("receipts") == 0
    with store.connection() as connection:
        assert connection.execute("SELECT status FROM effects WHERE tenant_id=?", (TENANT,)).fetchone()[0] == "RECONCILIATION_REQUIRED"

    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    store.simulation_mode = "AMBIGUOUS"
    assert error_code(post(client, "/api/cases/RL-001/execute")) == "RECONCILIATION_REQUIRED"
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM effects WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0]); payload["provider_request_id"] = "forged-provider"
        connection.execute(
            "UPDATE effects SET provider_request_id=?,payload=? WHERE tenant_id=?",
            ("forged-provider", json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    coordinated = post(client, "/api/cases/RL-001/reconcile")
    assert coordinated.status_code == 409 and error_code(coordinated) == "EFFECT_INVALID"
    assert store.count("receipts") == 0


def test_reconciliation_is_concurrent_idempotent_and_failed_observation_stays_ambiguous(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    store.simulation_mode = "AMBIGUOUS"
    assert error_code(post(client, "/api/cases/RL-001/execute")) == "RECONCILIATION_REQUIRED"
    with store.connection() as connection:
        connection.execute(
            "UPDATE connector_state SET payload=? WHERE tenant_id=? AND connector='HubSpot' AND object_id='hs-contact-2001'",
            (json.dumps({"owner": None}, sort_keys=True, separators=(",", ":")), TENANT),
        )
    failed = post(client, "/api/cases/RL-001/reconcile")
    assert failed.status_code == 409 and error_code(failed) == "RECONCILIATION_REQUIRED"
    assert store.count("receipts") == 0
    with store.connection() as connection:
        connection.execute(
            "UPDATE connector_state SET payload=? WHERE tenant_id=? AND connector='HubSpot' AND object_id='hs-contact-2001'",
            (json.dumps({"owner": "AE-West"}, sort_keys=True, separators=(",", ":")), TENANT),
        )

    barrier = threading.Barrier(2)
    def reconcile_once():
        barrier.wait()
        return post(client, "/api/cases/RL-001/reconcile")
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: reconcile_once(), range(2)))
    assert [response.status_code for response in responses] == [200, 200]
    assert responses[0].json()["receipt_hash"] == responses[1].json()["receipt_hash"]
    assert store.count("effects") == 1
    assert store.count("receipts") == 1


def test_outcome_rejects_tampered_receipt(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT,
        "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    with store.connection() as connection:
        row = connection.execute(
            "SELECT payload FROM receipts WHERE tenant_id=? AND id=?", (TENANT, "receipt-RL-001")
        ).fetchone()
        payload = json.loads(row[0])
        payload["status"] = "FORGED"
        connection.execute(
            "UPDATE receipts SET payload=? WHERE tenant_id=? AND id=?",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT, "receipt-RL-001"),
        )
    response = post(client, "/api/demo/advance-outcome", {
        "tenant_id": TENANT, "transition": "RL-001_MEETING_HELD"
    })
    assert response.status_code == 409 and error_code(response) == "RECEIPT_INVALID"


def test_unknown_mutation_fields_are_rejected(client):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    response = post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT,
        "expected_proposal_hash": case["proposal"]["proposal_hash"],
        "operation": "arbitrary",
    })
    assert response.status_code == 422
    execute = post(client, "/api/cases/RL-001/execute", {"tenant_id": TENANT, "target": "other"})
    assert execute.status_code == 422


def test_duplicate_json_keys_are_rejected_before_model_parsing(client):
    for content_type in ("application/json", "Application/JSON; Charset=UTF-8", "application/problem+json"):
        response = client.post(
            "/api/demo/reset",
            content='{"tenant_id":"tenant-other","tenant_id":"tenant-demo-001"}',
            headers={"Content-Type": content_type},
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "DUPLICATE_JSON_KEY"
    malformed = client.post(
        "/api/demo/reset", content='{"tenant_id":', headers={"Content-Type": "Application/JSON"}
    )
    assert malformed.status_code == 400 and error_code(malformed) == "INVALID_JSON"
    invalid_utf8 = client.post(
        "/api/demo/reset",
        content=b'{"tenant_id":"tenant-demo-001\xff"}',
        headers={"Content-Type": "application/json"},
    )
    assert invalid_utf8.status_code == 400 and error_code(invalid_utf8) == "INVALID_JSON"

    post(client, "/api/demo/reset")
    assert post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": True}).status_code == 200
    media_types = ("application/json", "Application/JSON; Charset=UTF-8", "application/problem+json")
    valid_reset_json = '{"tenant_id":"tenant-demo-001"}'
    forbidden_bodies = [
        valid_reset_json.encode("utf-16le"),
        valid_reset_json.encode("utf-16be"),
        valid_reset_json.encode("utf-32le"),
        valid_reset_json.encode("utf-32be"),
        b'{"tenant_id":"\x80"}',
        b'{"tenant_id":"\xc0\xaf"}',
        b'{"tenant_id":"\xe2\x82"}',
        b'{"tenant_id":"\xed\xa0\x80"}',
        b'{"tenant_id":"\xf4\x90\x80\x80"}',
        b'{"tenant_id":NaN}',
        b'{"tenant_id":Infinity}',
        b'{"tenant_id":-Infinity}',
        b'{"tenant_id":1e400}',
        b'{"tenant_id":-1e400}',
        b'{"tenant_id":' + (b"9" * 5_000) + b'}',
        (b"[" * 1_100) + b"0" + (b"]" * 1_100),
        b'{"tenant_id":"tenant-demo-001","extra":"\\ud800"}',
        b'{"tenant_id":"tenant-demo-001","extra":"\\udc00"}',
        b'{"tenant_id":"tenant-demo-001","\\ud800":"value"}',
        b'{"tenant_id":"' + (b"a" * 70_000) + b'"}',
    ]
    for content_type in media_types:
        for raw in forbidden_bodies:
            response = client.post("/api/demo/reset", content=raw, headers={"Content-Type": content_type})
            assert response.status_code == 400 and error_code(response) == "INVALID_JSON"
            assert client.get("/api/health").json()["kill_switch"] is True
        duplicate_surrogate = client.post(
            "/api/demo/reset",
            content=b'{"tenant_id":"tenant-demo-001","\\ud800":1,"\\ud800":2}',
            headers={"Content-Type": content_type},
        )
        assert duplicate_surrogate.status_code == 400 and error_code(duplicate_surrogate) == "DUPLICATE_JSON_KEY"
        assert client.get("/api/health").json()["kill_switch"] is True
    for content_type in (
        "application/json; charset=utf-16",
        "application/json; charset=utf-8; charset=utf8",
        "application/json; charset = utf-16",
        "application/json; charset",
        "application/json; charset=",
        "application/json; profile=test",
        "application/+json",
        "application/evil json+json",
        "+json",
        "text/problem+json",
    ):
        response = client.post("/api/demo/reset", content=valid_reset_json.encode(), headers={"Content-Type": content_type})
        assert response.status_code == 415 and error_code(response) == "UNSUPPORTED_MEDIA_TYPE"
        assert client.get("/api/health").json()["kill_switch"] is True
    missing_or_wrong_media_type = (
        ({}, b'{"tenant_id":"tenant-demo-001","enabled":false,"enabled":true}'),
        ({}, valid_reset_json.encode("utf-16le")),
        ({}, valid_reset_json.encode("utf-32le")),
        ({}, b'{"tenant_id":"' + (b"a" * 70_000) + b'"}'),
        ({"Content-Type": "text/plain"}, valid_reset_json.encode()),
    )
    for headers, raw in missing_or_wrong_media_type:
        response = client.post("/api/demo/reset", content=raw, headers=headers)
        assert response.status_code == 415 and error_code(response) == "UNSUPPORTED_MEDIA_TYPE"
        assert client.get("/api/health").json()["kill_switch"] is True
    for headers in (
        [("Content-Type", "application/json"), ("Content-Type", "text/plain")],
        [("Content-Type", "text/plain"), ("Content-Type", "application/json")],
    ):
        response = client.post("/api/demo/reset", content=valid_reset_json.encode(), headers=headers)
        assert response.status_code == 415 and error_code(response) == "UNSUPPORTED_MEDIA_TYPE"
        assert client.get("/api/health").json()["kill_switch"] is True
    for content_length_headers in (
        [("Content-Type", "application/json"), ("Content-Length", "9" * 5_000)],
        [("Content-Type", "application/json"), ("Content-Length", "1"), ("Content-Length", "2")],
    ):
        response = client.post("/api/demo/reset", content=valid_reset_json.encode(), headers=content_length_headers)
        assert response.status_code == 400 and error_code(response) == "INVALID_JSON"
        assert client.get("/api/health").json()["kill_switch"] is True
    paired_surrogate = client.post(
        "/api/demo/reset",
        content=b'{"tenant_id":"tenant-demo-001","extra":"\\ud83d\\ude00"}',
        headers={"Content-Type": "application/json"},
    )
    assert paired_surrogate.status_code == 422
    assert client.get("/api/health").json()["kill_switch"] is True
    assert post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": False}).status_code == 200


def test_bounded_body_reader_stops_before_consuming_later_chunks():
    chunks = [b"a" * 40_000, b"b" * 40_000, b"c" * 40_000]
    consumed = 0

    async def receive():
        nonlocal consumed
        chunk = chunks[consumed]
        consumed += 1
        return {"type": "http.request", "body": chunk, "more_body": consumed < len(chunks)}

    request = Request({"type": "http", "method": "POST", "path": "/", "headers": []}, receive)

    async def exercise():
        with pytest.raises(InvalidJsonPayload):
            await read_bounded_json_body(request)

    asyncio.run(exercise())
    assert consumed == 2


def test_middleware_streaming_limit_stops_without_content_length(store):
    app = create_app(store=store)
    chunks = [b"a" * 40_000, b"b" * 40_000, b"c" * 40_000]
    consumed = 0
    sent = []

    async def receive():
        nonlocal consumed
        chunk = chunks[consumed]
        consumed += 1
        return {"type": "http.request", "body": chunk, "more_body": consumed < len(chunks)}

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/demo/reset",
        "raw_path": b"/api/demo/reset",
        "query_string": b"",
        "headers": [(b"content-type", b"application/json")],
        "client": ("127.0.0.1", 12345),
        "server": ("127.0.0.1", 80),
        "root_path": "",
    }
    asyncio.run(app(scope, receive, send))
    assert consumed == 2
    assert next(message["status"] for message in sent if message["type"] == "http.response.start") == 400


def test_tenant_aggregates_and_snapshots_exclude_foreign_rows(store):
    store.reset(TENANT)
    store.run(TENANT)
    foreign = {
        "id": "RL-FOREIGN", "tenant_id": "tenant-other", "created_at": "2026-01-15T12:00:00.000000Z",
        "trace_id": "foreign", "case_type": "FOREIGN", "subject_id": "foreign", "title": "foreign",
        "summary": "foreign", "reason_code": "FOREIGN", "evidence_ids": [], "counterevidence": [],
        "exposure_min": "1.00", "exposure_max": "2.00", "currency": "USD", "status": "BLOCKED", "priority": "LOW",
    }
    with store.connection() as connection:
        connection.execute(
            "INSERT INTO cases (tenant_id,id,payload) VALUES (?,?,?)",
            ("tenant-other", "RL-FOREIGN", json.dumps(foreign, sort_keys=True, separators=(",", ":"))),
        )
        connection.execute(
            "INSERT INTO effects (tenant_id,idempotency_key,provider_request_id,status,payload) VALUES (?,?,?,?,?)",
            ("tenant-other", "foreign-effect", "foreign-request", "SIMULATED", "{}"),
        )
        summary = store.run_summary(connection)
    assert summary["case_count"] == 3
    assert summary["counters"]["effects"] == 0
    assert store.count("effects") == 0
    snapshot = store.deterministic_snapshot(TENANT)
    assert all(item.get("tenant_id") == TENANT for rows in snapshot.values() for item in rows)


def test_composite_foreign_keys_prevent_cross_tenant_links(store):
    store.reset(TENANT)
    store.run(TENANT)
    with store.connection() as connection:
        tables = {"proposals", "approvals", "receipts", "outcomes"}
        assert all(connection.execute(f"PRAGMA foreign_key_list({table})").fetchall() for table in tables)
        with pytest.raises(sqlite3.IntegrityError) as exc_info:
            connection.execute(
                "INSERT INTO approvals (tenant_id,id,proposal_id,approved_at,expires_at,payload) VALUES (?,?,?,?,?,?)",
                (
                    "tenant-other", "approval-foreign", "proposal-RL-001",
                    "2026-01-15T12:00:00.000000Z", "2026-01-15T12:15:00.000000Z", "{}",
                ),
            )
        assert exc_info.value.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_FOREIGNKEY


def test_completed_execution_replay_revalidates_guards_and_receipt(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    proposal_hash = case["proposal"]["proposal_hash"]
    post(client, "/api/cases/RL-001/approve", {"tenant_id": TENANT, "expected_proposal_hash": proposal_hash})
    assert post(client, "/api/cases/RL-001/execute").status_code == 200

    terminal_approval = post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": proposal_hash,
    })
    assert terminal_approval.status_code == 409 and error_code(terminal_approval) == "CASE_TERMINAL"

    post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": True})
    killed = post(client, "/api/cases/RL-001/execute")
    assert killed.status_code == 423 and error_code(killed) == "KILL_SWITCH_ACTIVE"
    post(client, "/api/system/kill-switch", {"tenant_id": TENANT, "enabled": False})

    store.tamper_proposal_for_test(TENANT, "RL-001", {"owner": "AE-East"})
    tampered = post(client, "/api/cases/RL-001/execute")
    assert tampered.status_code == 409 and error_code(tampered) == "PROPOSAL_HASH_MISMATCH"


def test_completed_execution_replay_rejects_expired_grant(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    store.advance_clock(minutes=16)
    replay = post(client, "/api/cases/RL-001/execute")
    assert replay.status_code == 409 and error_code(replay) == "APPROVAL_EXPIRED"


def test_receipt_reads_and_replays_reject_corrupted_hash(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM receipts WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload["post_state"] = {"owner": "FORGED"}
        connection.execute("UPDATE receipts SET payload=? WHERE tenant_id=?", (
            json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT,
        ))
    read = client.get(f"/api/cases/RL-001/receipt?tenant_id={TENANT}")
    replay = post(client, "/api/cases/RL-001/execute")
    assert read.status_code == 409 and error_code(read) == "RECEIPT_INVALID"
    assert replay.status_code == 409 and error_code(replay) == "RECEIPT_INVALID"


def test_receipt_rejects_effect_linkage_mismatch(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    with store.connection() as connection:
        connection.execute(
            "UPDATE effects SET provider_request_id='tampered-request' WHERE tenant_id=?",
            (TENANT,),
        )
    response = client.get(f"/api/cases/RL-001/receipt?tenant_id={TENANT}")
    assert response.status_code == 409 and error_code(response) == "RECEIPT_INVALID"


def test_persisted_projection_corruption_fails_closed(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM cases WHERE tenant_id=? AND id='RL-001'", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload["unexpected"] = "corrupt"
        connection.execute("UPDATE cases SET payload=? WHERE tenant_id=? AND id='RL-001'", (
            json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT,
        ))
    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 500 and error_code(response) == "PROJECTION_INVALID"


def test_public_projection_types_are_strict_at_runtime(client, store):
    post(client, "/api/demo/reset")
    post(client, "/api/demo/run")
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM proposals WHERE tenant_id=? AND case_id='RL-001'", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload["reversible"] = 1
        payload["approval_ttl_seconds"] = True
        connection.execute(
            "UPDATE proposals SET payload=? WHERE tenant_id=? AND case_id='RL-001'",
            (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 500 and error_code(response) == "PROJECTION_INVALID"


def test_persisted_projection_rows_bind_tenant_identity_and_links(client, store):
    def reset_run():
        post(client, "/api/demo/reset")
        post(client, "/api/demo/run")

    reset_run()
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM cases WHERE tenant_id=? AND id='RL-001'", (TENANT,)).fetchone()
        payload = json.loads(row[0]); payload["tenant_id"] = "tenant-forged"
        connection.execute("UPDATE cases SET payload=? WHERE tenant_id=? AND id='RL-001'", (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT))
    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 500 and error_code(response) == "PROJECTION_INVALID"

    reset_run()
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM cases WHERE tenant_id=? AND id='RL-001'", (TENANT,)).fetchone()
        payload = json.loads(row[0]); payload["id"] = "RL-002"
        connection.execute("UPDATE cases SET payload=? WHERE tenant_id=? AND id='RL-001'", (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT))
    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 500 and error_code(response) == "PROJECTION_INVALID"

    reset_run()
    with store.connection() as connection:
        row = connection.execute("SELECT id,payload FROM evidence WHERE tenant_id=? ORDER BY id LIMIT 1", (TENANT,)).fetchone()
        payload = json.loads(row["payload"]); payload["id"] = "evidence-forged"
        connection.execute("UPDATE evidence SET payload=? WHERE tenant_id=? AND id=?", (json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT, row["id"]))
    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 500 and error_code(response) == "PROJECTION_INVALID"

    reset_run()
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM proposals WHERE tenant_id=? AND case_id='RL-001'", (TENANT,)).fetchone()
        payload = json.loads(row[0]); payload["id"] = "proposal-forged"; payload["case_id"] = "RL-002"
        connection.execute(
            "UPDATE proposals SET id=?,payload=? WHERE tenant_id=? AND case_id='RL-001'",
            ("proposal-forged", json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    response = client.get(f"/api/cases/RL-001?tenant_id={TENANT}")
    assert response.status_code == 500 and error_code(response) == "PROJECTION_INVALID"

    reset_run()
    case = client.get(f"/api/cases/RL-001?tenant_id={TENANT}").json()
    post(client, "/api/cases/RL-001/approve", {
        "tenant_id": TENANT, "expected_proposal_hash": case["proposal"]["proposal_hash"],
    })
    post(client, "/api/cases/RL-001/execute")
    with store.connection() as connection:
        row = connection.execute("SELECT payload FROM receipts WHERE tenant_id=?", (TENANT,)).fetchone()
        payload = json.loads(row[0])
        payload.update({
            "id": "receipt-forged",
            "tenant_id": "tenant-forged",
            "trace_id": "trace-forged",
            "created_at": "2099-01-01T00:00:00.000000Z",
            "verified_at": "2099-01-01T00:00:00.000000Z",
        })
        payload["receipt_hash"] = store.receipt_hash(payload)
        connection.execute(
            "UPDATE receipts SET id=?,payload=? WHERE tenant_id=?",
            ("receipt-forged", json.dumps(payload, sort_keys=True, separators=(",", ":")), TENANT),
        )
    response = client.get(f"/api/cases/RL-001/receipt?tenant_id={TENANT}")
    assert response.status_code == 409 and error_code(response) == "RECEIPT_INVALID"


def test_static_ui_route_cannot_escape_dist(monkeypatch, tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("SAFE INDEX", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("TOP SECRET", encoding="utf-8")
    monkeypatch.setenv("RAPID_UI_DIST", str(dist))
    with TestClient(create_app(store=Store(tmp_path / "path.sqlite3"))) as static_client:
        response = static_client.get("/%2E%2E/secret.txt")
    assert response.status_code == 200
    assert response.text == "SAFE INDEX"


def test_non_fixture_mode_fails_closed(monkeypatch, tmp_path):
    monkeypatch.setenv("RAPID_MODE", "LIVE")
    with pytest.raises(RuntimeError, match="FIXTURE_MODE_REQUIRED"):
        create_app(store=Store(tmp_path / "bad.sqlite3"))
