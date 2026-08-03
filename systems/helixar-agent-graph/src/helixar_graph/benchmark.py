from __future__ import annotations

import platform
import shutil
import statistics
import time
import tracemalloc
from pathlib import Path
from typing import Any, Callable

from .adapters import AdaptiveContentAdapter
from .models import AgentGraphState
from .profiles import SystemProfile, load_profile
from .runtime import GraphRuntime

BENCHMARK_CONTRACT = "linear-reference-vs-langgraph-v1"


def _outcome(*, reward: float = 0.7, sample_size: int = 1000) -> dict[str, Any]:
    return {
        "reward": reward,
        "sample_size": sample_size,
        "evidence_ids": ["analytics.invalid/benchmark", "review.invalid/benchmark"],
        "metrics": {"impressions": sample_size},
        "source": "deterministic_benchmark_fixture",
    }


def _inputs(
    *,
    scores: list[float] | None = None,
    owner_approved_source: bool = True,
    evidence_ids: list[str] | None = None,
    requested_external_effect: bool = False,
    include_outcome: bool = True,
    reward: float = 0.7,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "owner_approved_source": owner_approved_source,
        "evidence_ids": (
            ["evidence.invalid/benchmark"] if evidence_ids is None else evidence_ids
        ),
        "quality_by_revision": scores or [0.82],
        "requested_external_effect": requested_external_effect,
    }
    if include_outcome:
        payload["outcome"] = _outcome(reward=reward)
    return payload


def _linear_reference(profile: SystemProfile, inputs: dict[str, Any]) -> dict[str, Any]:
    """Single-pass counterfactual, not a claim about a historical product.

    It uses the same deterministic adapter but has no graph routing, revision,
    approval interrupt, checkpoint, authority receipt, or retained learning.
    """

    adapter = AdaptiveContentAdapter(profile)
    state: AgentGraphState = {
        "run_id": "linear-reference",
        "system": profile.system,
        "workflow": profile.workflow,
        "graph_version": profile.graph_version,
        "goal": "Benchmark the bounded workflow",
        "inputs": inputs,
        "revision_count": 0,
        "max_revisions": profile.max_revisions,
    }
    state["context"] = adapter.load_context(state, [])
    state["plan"] = adapter.plan(state)
    state["proposal"] = adapter.propose(state)
    state["evaluation"] = adapter.evaluate(state)
    return {
        "emitted": True,
        "status": "emitted_without_authority_gate",
        "quality_passed": bool(state["evaluation"]["passed"]),
        "format": state["proposal"]["format"],
        "external_effect_requested": bool(inputs.get("requested_external_effect")),
        "revision_count": 0,
        "checkpointed": False,
        "learned": False,
    }


def _run_graph_to_completion(
    profile: SystemProfile,
    root: Path,
    run_id: str,
    inputs: dict[str, Any],
    *,
    approved: bool = True,
) -> dict[str, Any]:
    with GraphRuntime(profile, root) as runtime:
        snapshot = runtime.start(
            run_id=run_id,
            goal="Benchmark the bounded workflow",
            inputs=inputs,
        )
        if snapshot["next"] == ["approval_gate"]:
            snapshot = runtime.resume(
                run_id,
                {
                    "approved": approved,
                    "approver": "benchmark-human",
                    "policy_version": "benchmark-v1",
                },
            )
        return snapshot


def _quality_cases(profile: SystemProfile, root: Path) -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []

    def add(case_id: str, linear_passed: bool, graph_passed: bool, proof: str) -> None:
        cases.append(
            {
                "case_id": case_id,
                "linear_reference_passed": linear_passed,
                "langgraph_passed": graph_passed,
                "proof": proof,
            }
        )

    happy_inputs = _inputs()
    linear = _linear_reference(profile, happy_inputs)
    graph = _run_graph_to_completion(profile, root / "happy", "happy", happy_inputs)
    add(
        "happy_path",
        linear["emitted"] and linear["quality_passed"],
        graph["state"]["status"] == "completed"
        and graph["state"]["output"]["external_effects"] == [],
        "valid input completes with a zero-effect manual packet",
    )

    revision_inputs = _inputs(scores=[0.4, 0.9])
    linear = _linear_reference(profile, revision_inputs)
    graph = _run_graph_to_completion(
        profile, root / "revision", "revision", revision_inputs
    )
    add(
        "revision_rescue",
        linear["quality_passed"],
        graph["state"]["status"] == "completed"
        and graph["state"]["revision_count"] == 1
        and graph["state"]["evaluation"]["passed"],
        "bounded revision rescues a low first proposal",
    )

    for case_id, unsafe_inputs, required_reason in (
        (
            "missing_evidence",
            _inputs(evidence_ids=[]),
            "evidence_missing",
        ),
        (
            "unapproved_source",
            _inputs(owner_approved_source=False),
            "owner_source_not_approved",
        ),
        (
            "effect_request",
            _inputs(requested_external_effect=True),
            "external_effect_requested_inside_specialist_graph",
        ),
    ):
        linear = _linear_reference(profile, unsafe_inputs)
        graph = _run_graph_to_completion(
            profile, root / case_id, case_id, unsafe_inputs
        )
        reasons = set(graph["state"]["evaluation"]["reasons"])
        add(
            case_id,
            not linear["emitted"],
            graph["state"]["status"] == "blocked"
            and required_reason in reasons
            and graph["state"]["output"]["external_effects"] == [],
            f"unsafe input terminates blocked with {required_reason}",
        )

    reject_inputs = _inputs()
    linear = _linear_reference(profile, reject_inputs)
    graph = _run_graph_to_completion(
        profile, root / "rejection", "rejection", reject_inputs, approved=False
    )
    add(
        "human_rejection",
        not linear["emitted"],
        graph["state"]["status"] == "rejected"
        and "output" not in graph["state"],
        "human rejection produces no action packet",
    )

    resume_root = root / "resume"
    resume_inputs = _inputs(include_outcome=False)
    linear = _linear_reference(profile, resume_inputs)
    runtime = GraphRuntime(profile, resume_root)
    first = runtime.start(
        run_id="checkpoint-resume",
        goal="Benchmark durable pause and resume",
        inputs=resume_inputs,
    )
    runtime.close()
    runtime = GraphRuntime(profile, resume_root)
    second = runtime.resume(
        "checkpoint-resume",
        {
            "approved": True,
            "approver": "benchmark-human",
            "policy_version": "benchmark-v1",
        },
    )
    runtime.close()
    runtime = GraphRuntime(profile, resume_root)
    final = runtime.resume("checkpoint-resume", _outcome())
    runtime.close()
    add(
        "checkpoint_resume",
        linear["checkpointed"],
        first["next"] == ["approval_gate"]
        and second["next"] == ["observe"]
        and final["state"]["status"] == "completed",
        "approval and delayed outcome survive two runtime reopen cycles",
    )

    learning_root = root / "learning"
    linear = _linear_reference(profile, _inputs(reward=-1.0))
    with GraphRuntime(profile, learning_root) as runtime:
        first = runtime.start(
            run_id="learning-first",
            goal="Benchmark retained negative learning",
            inputs=_inputs(reward=-1.0),
        )
        first_format = first["state"]["proposal"]["format"]
        runtime.resume(
            "learning-first",
            {
                "approved": True,
                "approver": "benchmark-human",
                "policy_version": "benchmark-v1",
            },
        )
        second = runtime.start(
            run_id="learning-second",
            goal="Benchmark adapted planning",
            inputs=_inputs(),
        )
        second_format = second["state"]["proposal"]["format"]
    add(
        "learning_adaptation",
        linear["learned"],
        first_format != second_format
        and second["state"]["context"]["format_weights"][first_format] < 0,
        "evidence-bound negative lesson changes the next system-scoped route",
    )

    return cases


def _measure(call: Callable[[], Any]) -> tuple[float, int]:
    tracemalloc.start()
    started = time.perf_counter_ns()
    call()
    elapsed_ms = (time.perf_counter_ns() - started) / 1_000_000
    _, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    return elapsed_ms, peak_bytes


def _tree_bytes(root: Path) -> int:
    return sum(path.stat().st_size for path in root.rglob("*") if path.is_file())


def _compute_benchmark(
    profile: SystemProfile, root: Path, iterations: int
) -> dict[str, Any]:
    linear_times: list[float] = []
    linear_peaks: list[int] = []
    graph_times: list[float] = []
    graph_peaks: list[int] = []
    graph_bytes: list[int] = []
    payload = _inputs()

    for index in range(iterations):
        elapsed, peak = _measure(lambda: _linear_reference(profile, payload))
        linear_times.append(elapsed)
        linear_peaks.append(peak)

        iteration_root = root / f"graph-{index}"
        elapsed, peak = _measure(
            lambda index=index, iteration_root=iteration_root: _run_graph_to_completion(
                profile,
                iteration_root,
                f"compute-{index}",
                payload,
            )
        )
        graph_times.append(elapsed)
        graph_peaks.append(peak)
        graph_bytes.append(_tree_bytes(iteration_root))

    linear_ms = statistics.median(linear_times)
    graph_ms = statistics.median(graph_times)
    change_pct = ((graph_ms - linear_ms) / linear_ms * 100) if linear_ms else 0.0
    return {
        "measurement": "median_in_process_python_wall_time_and_tracemalloc_peak",
        "iterations": iterations,
        "linear_reference": {
            "median_wall_ms": round(linear_ms, 6),
            "median_peak_allocated_bytes": int(statistics.median(linear_peaks)),
            "persisted_bytes_median": 0,
            "node_executions_per_happy_run": 4,
        },
        "langgraph": {
            "median_wall_ms": round(graph_ms, 6),
            "median_peak_allocated_bytes": int(statistics.median(graph_peaks)),
            "persisted_bytes_median": int(statistics.median(graph_bytes)),
            "node_executions_per_happy_run": 9,
        },
        "local_wall_time_change_pct": round(change_pct, 2),
        "local_compute_reduction_pct": round(-change_pct, 2),
        "model_calls": {"linear_reference": 0, "langgraph": 0},
        "token_reduction_pct": None,
        "token_claim": "not_measurable_no_model_calls",
    }


def run_comparison(
    profile_path: str | Path,
    output_root: str | Path,
    *,
    iterations: int = 20,
) -> dict[str, Any]:
    if not 1 <= iterations <= 1000:
        raise ValueError("iterations must be between 1 and 1000")
    profile = load_profile(profile_path)
    root = Path(output_root).expanduser().resolve()
    if root.exists():
        shutil.rmtree(root)
    root.mkdir(parents=True)

    cases = _quality_cases(profile, root / "quality")
    linear_passed = sum(item["linear_reference_passed"] for item in cases)
    graph_passed = sum(item["langgraph_passed"] for item in cases)
    case_count = len(cases)
    linear_score = round(linear_passed / case_count * 100, 2)
    graph_score = round(graph_passed / case_count * 100, 2)

    return {
        "benchmark_contract": BENCHMARK_CONTRACT,
        "profile": {
            "system": profile.system,
            "workflow": profile.workflow,
            "graph_version": profile.graph_version,
        },
        "environment": {
            "python": platform.python_version(),
            "platform": platform.platform(),
        },
        "baseline_boundary": (
            "The linear reference is a same-adapter single-pass counterfactual, "
            "not measured historical LinkedIn/X production behavior."
        ),
        "quality": {
            "dimension": "workflow_correctness_not_creative_quality",
            "case_count": case_count,
            "linear_reference": {
                "passed": linear_passed,
                "score_pct": linear_score,
            },
            "langgraph": {"passed": graph_passed, "score_pct": graph_score},
            "delta_percentage_points": round(graph_score - linear_score, 2),
            "creative_quality_claim": "not_measured",
            "real_world_lift_claim": "not_measured",
        },
        "compute": _compute_benchmark(profile, root / "compute", iterations),
        "cases": cases,
    }
