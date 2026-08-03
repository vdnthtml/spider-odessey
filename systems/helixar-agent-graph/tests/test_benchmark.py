from pathlib import Path
import json

from helixar_graph.benchmark import run_comparison
from helixar_graph.cli import main


ROOT = Path(__file__).resolve().parents[1]


def test_comparison_separates_workflow_quality_from_creative_quality(tmp_path):
    result = run_comparison(
        ROOT / "profiles/linkedin.json",
        tmp_path,
        iterations=2,
    )

    assert result["benchmark_contract"] == "linear-reference-vs-langgraph-v1"
    assert result["quality"]["dimension"] == "workflow_correctness_not_creative_quality"
    assert result["quality"]["langgraph"]["passed"] == result["quality"]["case_count"]
    assert result["quality"]["langgraph"]["score_pct"] == 100.0
    assert result["quality"]["linear_reference"]["score_pct"] < 100.0
    assert result["quality"]["delta_percentage_points"] > 0


def test_comparison_reports_observed_compute_without_claiming_token_savings(tmp_path):
    result = run_comparison(
        ROOT / "profiles/x.json",
        tmp_path,
        iterations=2,
    )

    compute = result["compute"]
    assert compute["model_calls"]["linear_reference"] == 0
    assert compute["model_calls"]["langgraph"] == 0
    assert compute["token_reduction_pct"] is None
    assert compute["token_claim"] == "not_measurable_no_model_calls"
    assert compute["linear_reference"]["median_wall_ms"] > 0
    assert compute["langgraph"]["median_wall_ms"] > 0
    assert compute["langgraph"]["persisted_bytes_median"] > 0
    assert compute["linear_reference"]["persisted_bytes_median"] == 0
    assert isinstance(compute["local_wall_time_change_pct"], float)


def test_comparison_cases_prove_revision_safety_resume_and_learning(tmp_path):
    result = run_comparison(
        ROOT / "profiles/linkedin.json",
        tmp_path,
        iterations=1,
    )
    cases = {item["case_id"]: item for item in result["cases"]}

    assert cases["revision_rescue"]["langgraph_passed"] is True
    assert cases["revision_rescue"]["linear_reference_passed"] is False
    assert cases["missing_evidence"]["langgraph_passed"] is True
    assert cases["missing_evidence"]["linear_reference_passed"] is False
    assert cases["effect_request"]["langgraph_passed"] is True
    assert cases["effect_request"]["linear_reference_passed"] is False
    assert cases["checkpoint_resume"]["langgraph_passed"] is True
    assert cases["checkpoint_resume"]["linear_reference_passed"] is False
    assert cases["learning_adaptation"]["langgraph_passed"] is True
    assert cases["learning_adaptation"]["linear_reference_passed"] is False


def test_cli_writes_machine_readable_benchmark_report(tmp_path, capsys):
    report = tmp_path / "comparison.json"
    exit_code = main(
        [
            "--profile",
            str(ROOT / "profiles/linkedin.json"),
            "--db-root",
            str(tmp_path / "runtime"),
            "benchmark",
            "--iterations",
            "1",
            "--output",
            str(report),
        ]
    )

    assert exit_code == 0
    payload = json.loads(report.read_text(encoding="utf-8"))
    assert payload["quality"]["langgraph"]["score_pct"] == 100.0
    stdout = json.loads(capsys.readouterr().out)
    assert stdout["output"] == str(report.resolve())
