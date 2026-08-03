from pathlib import Path

from x_content_os.dystopia import sync_cycle
from x_content_os.engine import XContentEngine

from .helpers import T24, add_review, analytics_payload, build_to_publication


def test_partial_then_terminal_projection_succeeds_without_collision(tmp_path):
    engine = XContentEngine(tmp_path / "state")
    source, experiment, _, publication = build_to_publication(engine)
    vault = tmp_path / "vault"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    partial = sync_cycle(engine, experiment["id"], vault, T24)
    analytics = engine.add_analytics(analytics_payload(publication["id"]))
    add_review(engine, publication, [analytics["id"]])
    engine.create_decision(experiment["id"], created_at=T24)
    terminal = sync_cycle(engine, experiment["id"], vault, T24)
    assert partial["projection_type"] == "partial"
    assert terminal["projection_type"] == "terminal"
    assert partial["path"] != terminal["path"]
    assert Path(partial["path"]).exists() and Path(terminal["path"]).exists()
    terminal_text = Path(terminal["path"]).read_text(encoding="utf-8")
    assert source["proof"] not in terminal_text
    assert publication["final_text"] not in terminal_text


def test_terminal_projection_replay_is_idempotent_and_calendar_independent(tmp_path):
    engine = XContentEngine(tmp_path / "state")
    _, experiment, _, publication = build_to_publication(engine)
    analytics = engine.add_analytics(analytics_payload(publication["id"]))
    add_review(engine, publication, [analytics["id"]])
    engine.create_decision(experiment["id"], created_at=T24)
    vault = tmp_path / "vault"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    first = sync_cycle(engine, experiment["id"], vault, T24)
    second = sync_cycle(engine, experiment["id"], vault, T24)
    assert first["digest"] == second["digest"]
    assert first["path"] == second["path"]
    assert second["created"] is False


def test_projection_receipt_carries_environment_and_redaction_manifest(tmp_path):
    engine = XContentEngine(tmp_path / "state")
    _, experiment, _, _ = build_to_publication(engine)
    vault = tmp_path / "vault"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    result = sync_cycle(engine, experiment["id"], vault, T24)
    receipt = engine.store.get("projection_receipt", result["projection_receipt_id"])
    assert receipt["environment_class"] == "demo"
    assert "source.proof" in receipt["omitted_private_fields"]
    assert receipt["deterministic_timestamp_input"] == T24
