from __future__ import annotations

from fastapi.testclient import TestClient


def bootstrap(client: TestClient, key: str = "bootstrap") -> dict[str, object]:
    response = client.post(
        "/api/v1/runs",
        json={"fixture_pack": "FX-ALL", "idempotency_key": key},
    )
    assert response.status_code == 201
    return response.json()


def test_health_reports_fixture_readiness_without_secret_details(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ready"
    assert body["fixture_count"] == 18
    assert body["fixture_mode_only"] is True
    assert body["external_network_enabled"] is False
    assert body["external_writes_enabled"] is False
    assert "secret" not in str(body).lower()


def test_fixture_replay_is_idempotent_and_hash_stable(client: TestClient) -> None:
    first = bootstrap(client, "replay-one")
    second = bootstrap(client, "replay-two")
    repeated = bootstrap(client, "replay-one")

    assert first["output_hash"] == second["output_hash"]
    assert first["run_id"] == repeated["run_id"]
    assert first["external_read_count"] == 0
    assert first["external_write_count"] == 0


def test_required_read_and_detail_routes_expose_fixture_data(client: TestClient) -> None:
    run = bootstrap(client)
    lists = {
        "signals": client.get("/api/v1/signals"),
        "pain": client.get("/api/v1/pain-clusters"),
        "overlap": client.get("/api/v1/overlap"),
        "bets": client.get("/api/v1/bets"),
        "receipts": client.get("/api/v1/receipts"),
        "metrics": client.get("/api/v1/metrics"),
        "sources": client.get("/api/v1/sources"),
    }
    assert all(response.status_code == 200 for response in lists.values())
    assert lists["bets"].json()
    assert all(item["fixture_or_live"] == "fixture" for item in lists["bets"].json())

    bet = lists["bets"].json()[0]
    signal = lists["signals"].json()[0]
    pain = lists["pain"].json()[0]
    assert client.get(f"/api/v1/runs/{run['run_id']}").status_code == 200
    assert client.get(f"/api/v1/bets/{bet['bet_id']}").status_code == 200
    assert client.get(f"/api/v1/signals/{signal['topic_id']}").status_code == 200
    assert client.get(f"/api/v1/pain-clusters/{pain['cluster_id']}").status_code == 200


def test_approval_is_idempotent_and_writes_one_decision_receipt(client: TestClient) -> None:
    bootstrap(client)
    bet_id = client.get("/api/v1/bets").json()[0]["bet_id"]
    payload = {
        "decision": "approve",
        "rationale": "Fixture evidence satisfies the provisional oracle.",
        "reviewer_ref": "vedant",
        "idempotency_key": "approve-once",
    }

    first = client.post(f"/api/v1/bets/{bet_id}/decisions", json=payload)
    second = client.post(f"/api/v1/bets/{bet_id}/decisions", json=payload)
    receipts = client.get("/api/v1/receipts").json()

    assert first.status_code == second.status_code == 201
    assert first.json() == second.json()
    decision_receipts = [item for item in receipts if item["action_type"] == "human_approve"]
    assert len(decision_receipts) == 1
    assert first.json()["decision"]["new_state"] == "approved"


def test_decision_requires_rationale_and_returns_typed_error(client: TestClient) -> None:
    bootstrap(client)
    bet_id = client.get("/api/v1/bets").json()[0]["bet_id"]
    response = client.post(
        f"/api/v1/bets/{bet_id}/decisions",
        json={
            "decision": "hold",
            "rationale": "",
            "reviewer_ref": "vedant",
            "idempotency_key": "bad-hold",
        },
    )

    assert response.status_code == 422
    body = response.json()
    assert body["error_code"] == "VALIDATION_ERROR"
    assert body["retryable"] is False
    assert "secret" not in str(body).lower()
