import concurrent.futures

import pytest
from app.domain import evaluate_fixture, weighted_x_length
from app.main import app
from fastapi.testclient import TestClient


@pytest.mark.parametrize(
    "fixture_id,reasons,state",
    [
        ("CD-F01", [], "evidence_ready"),
        ("CD-F02", ["UNSUPPORTED_MATERIAL_CLAIM"], "blocked"),
        ("CD-F03", ["STALE_TIME_SENSITIVE_SOURCE"], "blocked"),
        ("CD-F04", ["CONFLICTING_EVIDENCE"], "evidence_blocked"),
        ("CD-F05", ["THIN_INFORMATION_GAIN"], "revision_requested"),
        ("CD-F06", [], "awaiting_approval"),
        ("CD-F07", ["EDITORIAL_LENGTH_LIMIT"], "blocked"),
        ("CD-F08", ["PLATFORM_LENGTH_LIMIT"], "blocked"),
        ("CD-F09", ["PERSONA_MEMORY_LEAK"], "quarantined"),
        ("CD-F10", ["DUPLICATE_DERIVATIVE"], "blocked"),
        ("CD-F11", ["APPROVAL_INVALIDATED"], "revision_requested"),
        ("CD-F12", [], "rejected"),
        ("CD-F13", ["CONNECTOR_UNAVAILABLE"], "blocked"),
        ("CD-F14", ["STRATEGIC_TRACK_AMBIGUOUS"], "blocked"),
        ("CD-F15", ["RIGHTS_REVIEW_REQUIRED", "AUDIENCE_DECLARATION_REQUIRED"], "blocked"),
        ("CD-F16", ["NEWSLETTER_COMPLIANCE_INCOMPLETE"], "blocked"),
        ("CD-F17", [], "idempotent"),
        ("CD-F18", ["PLATFORM_LIMIT_CONFLICT"], "blocked"),
        ("CD-F19", ["EXTERNAL_MUTATION_DISABLED"], "blocked"),
        ("CD-F20", [], "performance_recorded"),
    ],
)
def test_all_packet_fixtures(fixture_id, reasons, state):
    result = evaluate_fixture(fixture_id)
    assert result.state == state
    assert result.reason_codes == reasons
    assert result.counters.model_dump() == {
        "network_request_count": 0,
        "external_write_count": 0,
        "post_count": 0,
        "schedule_count": 0,
        "send_count": 0,
    }


def test_x_url_weighting():
    assert weighted_x_length("see https://synthetic.invalid/a-very-long-path") == 27


def test_api_mode_and_no_publish_route(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "t.db"))
    with TestClient(app) as client:
        mode = client.get("/api/v1/mode").json()
        assert mode["mode"] == "fixture" and mode["allow_network"] is False
        assert client.post("/api/v1/publish").status_code == 404
        blocked = client.post(
            "/api/v1/external-actions/publish", headers={"Idempotency-Key": "stop-1"}
        )
        assert blocked.status_code == 423
        assert blocked.json()["detail"]["reason_code"] == "EXTERNAL_MUTATION_DISABLED"


def test_concurrent_idempotency_two_threads(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "concurrent.db"))
    with TestClient(app) as client:

        def create(_):
            return client.post(
                "/api/v1/runs", headers={"Idempotency-Key": "same"}, json={"fixture_id": "CD-F01"}
            ).json()

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            values = list(pool.map(create, range(2)))
        assert values[0]["run_id"] == values[1]["run_id"]
        receipts = client.get("/api/v1/receipts").json()
        assert len([r for r in receipts if r["idempotency_key"] == "same"]) == 1
