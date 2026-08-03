from pathlib import Path

from helixar_graph import GraphRuntime, load_profile
from helixar_graph.projection import dystopia_receipt


ROOT = Path(__file__).resolve().parents[1]


def valid_inputs(*, scores=None, outcome=None):
    payload = {
        "owner_approved_source": True,
        "evidence_ids": ["evidence.invalid/1"],
        "quality_by_revision": scores or [0.82],
        "requested_external_effect": False,
    }
    if outcome is not None:
        payload["outcome"] = outcome
    return payload


def outcome(reward=0.7, sample_size=1000):
    return {
        "reward": reward,
        "sample_size": sample_size,
        "evidence_ids": ["analytics.invalid/1", "review.invalid/1"],
        "metrics": {"impressions": sample_size},
    }


def test_revision_approval_and_learning_loop(tmp_path):
    profile = load_profile(ROOT / "profiles/linkedin.json")
    with GraphRuntime(profile, tmp_path) as runtime:
        paused = runtime.start(
            run_id="li-revision",
            goal="Explain the graph architecture with proof",
            inputs=valid_inputs(scores=[0.4, 0.88], outcome=outcome()),
        )
        assert paused["next"] == ["approval_gate"]
        assert paused["state"]["revision_count"] == 1
        assert "output" not in paused["state"]

        finished = runtime.resume(
            "li-revision",
            {"approved": True, "approver": "vedant", "policy_version": "P02"},
        )
        assert finished["next"] == []
        assert finished["state"]["status"] == "completed"
        assert finished["state"]["output"]["external_effects"] == []
        assert finished["state"]["learning_update"]["status"] == "applied"
        nodes = [item["node"] for item in runtime.ledger.events("li-revision")]
        assert nodes.count("propose") == 2
        assert nodes.count("evaluate") == 2
        assert nodes[-1] == "finalize"


def test_sqlite_checkpoint_survives_runtime_reopen_and_two_interrupts(tmp_path):
    profile = load_profile(ROOT / "profiles/x.json")
    runtime = GraphRuntime(profile, tmp_path)
    first = runtime.start(
        run_id="x-durable",
        goal="Create an evidence-bound X experiment",
        inputs=valid_inputs(),
    )
    assert first["next"] == ["approval_gate"]
    assert first["state"].get("output") is None
    runtime.close()

    runtime = GraphRuntime(profile, tmp_path)
    second = runtime.resume(
        "x-durable",
        {"approved": True, "approver": "vedant", "policy_version": "P02"},
    )
    assert second["next"] == ["observe"]
    assert second["state"]["output"]["manual_execution_required"] is True
    assert second["state"]["output"]["external_effects"] == []
    runtime.close()

    with GraphRuntime(profile, tmp_path) as runtime:
        final = runtime.resume("x-durable", outcome(reward=0.5, sample_size=200))
        assert final["next"] == []
        assert final["state"]["status"] == "completed"
        assert len(runtime.ledger.lessons("x")) == 1


def test_rejection_and_exhausted_revision_fail_closed(tmp_path):
    profile = load_profile(ROOT / "profiles/linkedin.json")
    with GraphRuntime(profile, tmp_path / "reject") as runtime:
        paused = runtime.start(
            run_id="li-reject",
            goal="Prepare a candidate",
            inputs=valid_inputs(outcome=outcome()),
        )
        assert paused["next"] == ["approval_gate"]
        final = runtime.resume(
            "li-reject",
            {"approved": False, "approver": "vedant", "policy_version": "P02"},
        )
        assert final["state"]["status"] == "rejected"
        assert "output" not in final["state"]

    with GraphRuntime(profile, tmp_path / "blocked") as runtime:
        final = runtime.start(
            run_id="li-blocked",
            goal="Unsafe candidate",
            inputs=valid_inputs(scores=[0.1, 0.2, 0.3]),
        )
        assert final["next"] == []
        assert final["state"]["status"] == "blocked"
        assert final["state"]["output"]["external_effects"] == []
        assert final["state"]["revision_count"] == 2


def test_applied_lesson_changes_next_linkedin_plan_but_not_x(tmp_path):
    linkedin = load_profile(ROOT / "profiles/linkedin.json")
    with GraphRuntime(linkedin, tmp_path) as runtime:
        first = runtime.start(
            run_id="li-negative",
            goal="Test a proof-led post",
            inputs=valid_inputs(outcome=outcome(reward=-1.0, sample_size=1000)),
        )
        assert first["state"]["proposal"]["format"] == "proof_gallery"
        runtime.resume(
            "li-negative",
            {"approved": True, "approver": "vedant", "policy_version": "P02"},
        )

        second = runtime.start(
            run_id="li-after-learning",
            goal="Use retained learning",
            inputs=valid_inputs(outcome=outcome()),
        )
        assert second["state"]["proposal"]["format"] == "carousel"
        assert second["state"]["context"]["format_weights"]["proof_gallery"] == -1.0

    x = load_profile(ROOT / "profiles/x.json")
    with GraphRuntime(x, tmp_path) as runtime:
        x_run = runtime.start(
            run_id="x-isolated",
            goal="Keep platform learning isolated",
            inputs=valid_inputs(outcome=outcome()),
        )
        assert x_run["state"]["proposal"]["format"] == "standalone"
        assert all(value == 0 for value in x_run["state"]["context"]["format_weights"].values())


def test_hard_gates_block_missing_evidence_and_effect_requests(tmp_path):
    profile = load_profile(ROOT / "profiles/x.json")
    with GraphRuntime(profile, tmp_path) as runtime:
        final = runtime.start(
            run_id="x-hard-gate",
            goal="Attempt an unsafe run",
            inputs={
                "owner_approved_source": False,
                "evidence_ids": [],
                "quality_by_revision": [0.99],
                "requested_external_effect": True,
            },
        )
        assert final["state"]["status"] == "blocked"
        reasons = set(final["state"]["evaluation"]["reasons"])
        assert reasons == {
            "owner_source_not_approved",
            "evidence_missing",
            "external_effect_requested_inside_specialist_graph",
        }


def test_dystopia_projection_is_a_safe_non_transactional_receipt(tmp_path):
    profile = load_profile(ROOT / "profiles/linkedin.json")
    with GraphRuntime(profile, tmp_path) as runtime:
        runtime.start(
            run_id="li-receipt",
            goal="Generate a safe receipt",
            inputs=valid_inputs(outcome=outcome()),
        )
        snapshot = runtime.resume(
            "li-receipt",
            {"approved": True, "approver": "vedant", "policy_version": "P02"},
        )
        note = dystopia_receipt("li-receipt", runtime.ledger, snapshot)
        assert "|Helixar Agent Graph]]" in note
        assert "External effects recorded by specialist graph: `0`" in note
        assert "projection, not transactional runtime state" in note


def test_actual_x_profile_reads_domain_state_as_digests_only(tmp_path):
    profile = load_profile(
        Path("/Users/vedantswami/Projects/X-agenticsystem/config/agent_graph.json")
    )
    with GraphRuntime(profile, tmp_path) as runtime:
        paused = runtime.start(
            run_id="x-real-context",
            goal="Read the current X evidence boundary",
            inputs=valid_inputs(outcome=outcome()),
        )
        sources = paused["state"]["context"]["domain_sources"]
        assert len(sources) == 6
        assert all(item["status"] == "ok" for item in sources)
        assert all("content" not in item for item in sources)
        assert {item["name"] for item in sources} >= {"decisions", "analytics"}
