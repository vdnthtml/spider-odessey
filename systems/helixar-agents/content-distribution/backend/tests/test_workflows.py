from app.main import app
from fastapi.testclient import TestClient


def test_complete_operator_workflow(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "flow.db"))
    with TestClient(app) as c:
        run = c.post(
            "/api/v1/runs", headers={"Idempotency-Key": "r1"}, json={"fixture_id": "CD-F06"}
        ).json()
        assert run["state"] == "awaiting_approval"
        draft = c.get("/api/v1/drafts/draft_fixture_06").json()
        approval = c.post(
            "/api/v1/approvals",
            headers={"Idempotency-Key": "a1"},
            json={
                "subject_id": draft["draft_id"],
                "subject_hash": draft["content_hash"],
                "decision": "approve",
            },
        ).json()
        assert approval["subject_hash"] == draft["content_hash"]
        derivatives = c.post(
            f"/api/v1/drafts/{draft['draft_id']}/derive", headers={"Idempotency-Key": "d1"}
        ).json()
        assert {d["platform"] for d in derivatives} == {
            "wordpress",
            "linkedin",
            "x",
            "youtube",
            "newsletter",
        }
        assert all(d["state"] == "awaiting_approval" for d in derivatives)
        preview = c.post(
            "/api/v1/previews",
            headers={"Idempotency-Key": "p1"},
            json={"derivative_id": derivatives[0]["derivative_id"]},
        ).json()
        assert preview["external_action"] == "disabled" and preview["network_allowed"] is False


def test_revision_new_hash_invalidates_approval(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "rev.db"))
    with TestClient(app) as c:
        c.post("/api/v1/runs", headers={"Idempotency-Key": "r"}, json={"fixture_id": "CD-F06"})
        old = c.get("/api/v1/drafts/draft_fixture_06").json()
        c.post(
            "/api/v1/approvals",
            headers={"Idempotency-Key": "a"},
            json={
                "subject_id": old["draft_id"],
                "subject_hash": old["content_hash"],
                "decision": "approve",
            },
        )
        new = c.patch(
            "/api/v1/drafts/draft_fixture_06",
            headers={"Idempotency-Key": "edit"},
            json={"body_markdown": "A revised synthetic decision framework."},
        ).json()
        assert new["revision"] == 2 and new["content_hash"] != old["content_hash"]
        assert new["source_asset_state"] == "revision_requested"


def test_scope_mismatch_performance_rejected(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "scope.db"))
    with TestClient(app) as c:
        resp = c.post(
            "/api/v1/performance-events/import",
            headers={"Idempotency-Key": "m"},
            json={
                "derivative_id": "derivative_fixture_li",
                "published_content_hash": "bad",
                "persona_id": "persona_fixture_client_a",
                "metric_name": "impressions",
                "metric_value": 2,
            },
        )
        assert resp.status_code == 422


def test_personas_contain_no_voice_content():
    with TestClient(app) as c:
        data = c.get("/api/v1/personas").json()
        assert len(data) == 4
        assert all("voice_content" not in p for p in data)


def test_append_only_revision_history_and_hash_guard(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "history.db"))
    with TestClient(app) as c:
        c.post("/api/v1/runs", headers={"Idempotency-Key": "run"}, json={"fixture_id": "CD-F06"})
        old = c.get("/api/v1/drafts/draft_fixture_06").json()
        changed = c.patch(
            "/api/v1/drafts/draft_fixture_06",
            headers={"Idempotency-Key": "edit"},
            json={"body_markdown": "A second synthetic revision."},
        ).json()
        history = c.get("/api/v1/drafts/draft_fixture_06/history").json()
        assert [item["revision"] for item in history] == [1, 2]
        rejected = c.post(
            "/api/v1/approvals",
            headers={"Idempotency-Key": "stale"},
            json={
                "subject_id": changed["draft_id"],
                "subject_hash": old["content_hash"],
                "decision": "approve",
            },
        )
        assert rejected.status_code == 409


def test_manual_provenance_performance_and_scoped_lesson(tmp_path, monkeypatch):
    monkeypatch.setenv("CD_DB_PATH", str(tmp_path / "feedback.db"))
    with TestClient(app) as c:
        manual = c.post(
            "/api/v1/external-receipts/import",
            headers={"Idempotency-Key": "manual"},
            json={
                "derivative_id": "derivative_fixture_linkedin",
                "published_content_hash": "a" * 64,
                "platform": "linkedin",
                "external_id": "li_fixture_reported",
            },
        ).json()
        assert manual["provenance"] == "human_reported" and manual["executed_by_h3"] is False
        event = c.post(
            "/api/v1/performance-events/import",
            headers={"Idempotency-Key": "metric"},
            json={
                "derivative_id": "derivative_fixture_linkedin",
                "published_content_hash": "a" * 64,
                "persona_id": "persona_fixture_founder",
                "metric_name": "fixture_impressions",
                "metric_value": 4,
            },
        ).json()
        lesson = c.post(
            "/api/v1/lesson-candidates",
            headers={"Idempotency-Key": "lesson"},
            json={
                "performance_event_id": event["performance_event_id"],
                "proposed_rule": "Retest in this fixture scope.",
            },
        ).json()
        assert lesson["status"] == "proposed"
        assert lesson["scope"]["persona_id"] == "persona_fixture_founder"
