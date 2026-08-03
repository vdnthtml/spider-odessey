import pytest

from x_content_os.dystopia import sync_cycle
from x_content_os.engine import XContentEngine
from x_content_os.validation import NO_MEDIA_MANIFEST

from .helpers import T0, analytics_payload, build_to_champion, build_to_publication, thread_segments


def test_invalid_publication_timestamp_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    approval = engine.create_approval(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "final_text": "Approved final",
            "thread_segments": segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approver": "Vedant",
            "policy_version": "P02-v1",
            "approved_at": T0,
        }
    )
    with pytest.raises(ValueError, match="RFC3339"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": "2026-99-99 nope",
                "final_text": "Approved final",
                "format": "thread",
                "thread_segments": segments,
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": approval["id"],
            }
        )


def test_invalid_analytics_timestamp_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, _, _, publication = build_to_publication(engine)
    payload = analytics_payload(publication["id"])
    payload["captured_at"] = "2026-02-30T11:00:00Z"
    with pytest.raises(ValueError, match="valid RFC3339"):
        engine.add_analytics(payload)


def test_projection_requires_explicit_strict_timestamp(tmp_path):
    engine = XContentEngine(tmp_path / "state")
    _, experiment, _, _ = build_to_publication(engine)
    vault = tmp_path / "vault"
    vault.mkdir()
    (vault / "AGENTS.md").write_text("# Test", encoding="utf-8")
    with pytest.raises(ValueError, match="RFC3339"):
        sync_cycle(engine, experiment["id"], vault, "tomorrow")
