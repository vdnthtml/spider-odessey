from __future__ import annotations

from pathlib import Path
from typing import Any

from x_content_os.dystopia import sync_cycle
from x_content_os.engine import XContentEngine
from x_content_os.validation import NO_MEDIA_MANIFEST


T0 = "2026-07-22T10:00:00+05:30"
T1 = "2026-07-22T11:00:00+05:30"
T24 = "2026-07-23T10:00:00+05:30"


def source_payload(environment_class: str = "demo") -> dict[str, Any]:
    return {
        "title": "A real operator observation",
        "origin": "owner_voice",
        "thesis": "Distribution compounds when the evidence and the voice stay connected.",
        "proof": "LP-001 closed with a retained review; LP-002 has an immutable identity.",
        "implication": "Ship account-local experiments, not generic platform folklore.",
        "tension": "Most content systems optimize the draft and forget the learning loop.",
        "question": "What does your next post know about your last one?",
        "audience": "founders building AI-native operating systems",
        "pillar": "agentic systems",
        "owner_approved": True,
        "evidence_ids": ["LI-LP-001", "LI-LP-002"],
        "provenance": {"kind": "owner_observation", "source_ref": "fixture"},
        "environment_class": environment_class,
        "created_at": T0,
    }


def build_to_champion(
    engine: XContentEngine, route_id: str = "route_2"
) -> tuple[dict[str, Any], dict[str, Any]]:
    source = engine.add_source(source_payload(engine.environment_class))
    experiment = engine.create_experiment(
        source["id"],
        "route format",
        "A proof thread will create deeper intent than a standalone claim.",
        created_at=T0,
    )
    engine.select_champion(experiment["id"], route_id)
    return source, experiment


def thread_segments(root_id: str = "1234567890", root_text: str = "Approved final"):
    return [
        {
            "position": 1,
            "post_id": root_id,
            "url": f"https://x.com/vedant/status/{root_id}",
            "text": root_text,
        },
        {
            "position": 2,
            "post_id": str(int(root_id) + 1),
            "url": f"https://x.com/vedant/status/{int(root_id) + 1}",
            "text": "Evidence and payoff",
        },
    ]


def build_to_publication(
    engine: XContentEngine,
    *,
    post_id: str = "1234567890",
    final_text: str = "Approved final",
) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any], dict[str, Any]]:
    source, experiment = build_to_champion(engine)
    segments = thread_segments(post_id, final_text)
    approval = engine.create_approval(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "final_text": final_text,
            "thread_segments": segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approver": "Vedant",
            "policy_version": "P02-v1",
            "approved_at": T0,
        }
    )
    publication = engine.record_publication(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "x_post_id": post_id,
            "x_url": f"https://x.com/vedant/status/{post_id}",
            "published_at": T0,
            "final_text": final_text,
            "format": "thread",
            "thread_segments": segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approval_id": approval["id"],
        }
    )
    return source, experiment, approval, publication


def analytics_payload(publication_id: str, *, checkpoint: str = "1h", captured_at: str = T1):
    return {
        "publication_id": publication_id,
        "checkpoint": checkpoint,
        "captured_at": captured_at,
        "source": "owner_export",
        "quality": "verified",
        "window": {"start_at": T0, "end_at": captured_at},
        "scope": "root_post",
        "impressions": 2500,
        "replies": 11,
        "reposts": 4,
        "bookmarks": None,
        "follows": 3,
    }


def add_review(
    engine: XContentEngine, publication: dict[str, Any], analytics_ids: list[str]
) -> dict[str, Any]:
    return engine.add_outcome_review(
        {
            "publication_id": publication["id"],
            "analytics_ids": analytics_ids,
            "distribution": {"impressions": "observed"},
            "resonance": {"replies": "relevant"},
            "audience_quality": {"fit": "strong"},
            "business_movement": {"status": "unknown"},
            "confounders": [],
            "consistency": "unknown",
            "worked": "Specific proof generated relevant founder replies.",
            "failed": "The final post did not expose the artifact itself.",
            "unexpected": "Two replies asked for the ledger.",
            "reviewed_by": "Vedant",
            "reviewed_at": T24,
        }
    )


def build_complete_loop(
    state_root: Path, vault_root: Path | None = None
) -> tuple[XContentEngine, dict[str, Any], dict[str, Any], dict[str, Any]]:
    engine = XContentEngine(state_root)
    _, experiment, _, publication = build_to_publication(engine)
    first = engine.add_analytics(analytics_payload(publication["id"]))
    second_payload = analytics_payload(
        publication["id"], checkpoint="24h", captured_at=T24
    )
    second = engine.add_analytics(second_payload)
    add_review(engine, publication, [first["id"], second["id"]])
    decision = engine.create_decision(experiment["id"], created_at=T24)
    if vault_root is not None:
        vault_root.mkdir(parents=True, exist_ok=True)
        (vault_root / "AGENTS.md").write_text("# Test", encoding="utf-8")
        sync_cycle(engine, experiment["id"], vault_root, T24)
    return engine, experiment, publication, decision
