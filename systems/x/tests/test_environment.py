import pytest

from x_content_os.engine import XContentEngine

from .helpers import build_complete_loop, source_payload


def test_demo_source_cannot_enter_real_experiment(tmp_path):
    demo = XContentEngine(tmp_path, "demo")
    source = demo.add_source(source_payload("demo"))
    real = XContentEngine(tmp_path, "real")
    with pytest.raises(ValueError, match="Cross-environment"):
        real.create_experiment(source["id"], "format", "invalid mixed lineage")


def test_real_audit_cannot_consume_demo_entities(tmp_path):
    demo = XContentEngine(tmp_path / "state", "demo")
    demo.add_source(source_payload("demo"))
    result = XContentEngine(tmp_path / "state", "real").audit(record_run=False)
    assert result["environment_class"] == "real"
    assert result["counts"]["source"] == 0
    assert result["ok"] is False


def test_cli_status_reports_actual_lineage_counts(tmp_path):
    demo = XContentEngine(tmp_path, "demo")
    demo.add_source(source_payload("demo"))
    assert demo.status()["environment_class"] == "demo"
    assert demo.status()["counts"]["source"] == 1
    assert XContentEngine(tmp_path, "real").status()["counts"]["source"] == 0


def test_demo_decision_is_invisible_to_real_queries(tmp_path):
    demo, _, _, decision = build_complete_loop(tmp_path / "state", tmp_path / "vault")
    assert demo.store.get("decision", decision["id"])["environment_class"] == "demo"
    with pytest.raises(ValueError, match="Cross-environment"):
        XContentEngine(tmp_path / "state", "real").store.get("decision", decision["id"])
