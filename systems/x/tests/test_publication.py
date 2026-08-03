import pytest

from x_content_os.engine import XContentEngine
from x_content_os.validation import NO_MEDIA_MANIFEST

from .helpers import T0, build_to_champion, build_to_publication, thread_segments


def test_url_and_platform_id_mismatch_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments("111")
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
    with pytest.raises(ValueError, match="exactly match"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "999",
                "x_url": "https://x.com/vedant/status/111",
                "published_at": T0,
                "final_text": "Approved final",
                "format": "thread",
                "thread_segments": segments,
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": approval["id"],
            }
        )


def test_second_duplicate_publication_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, _, approval, publication = build_to_publication(engine)
    with pytest.raises(ValueError, match="lifecycle"):
        engine.record_publication(
            {
                "experiment_id": publication["experiment_id"],
                "selected_route_id": publication["selected_route_id"],
                "x_post_id": "1234567899",
                "x_url": "https://x.com/vedant/status/1234567899",
                "published_at": T0,
                "final_text": publication["final_text"],
                "format": "thread",
                "thread_segments": thread_segments("1234567899"),
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": approval["id"],
            }
        )


def test_superseding_correction_preserves_original(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, original = build_to_publication(engine)
    corrected_segments = thread_segments("2234567890", "Corrected final")
    approval = engine.create_approval(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "final_text": "Corrected final",
            "thread_segments": corrected_segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approver": "Vedant",
            "policy_version": "P02-v1",
            "approved_at": T0,
            "supersedes_publication_id": original["id"],
        }
    )
    correction = engine.record_publication(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "x_post_id": "2234567890",
            "x_url": "https://x.com/vedant/status/2234567890",
            "published_at": T0,
            "final_text": "Corrected final",
            "format": "thread",
            "thread_segments": corrected_segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approval_id": approval["id"],
            "supersedes_publication_id": original["id"],
        }
    )
    assert correction["supersedes_publication_id"] == original["id"]
    assert engine.store.get("publication", original["id"])["final_text"] == "Approved final"
    assert len(engine.store.history("publication")) == 2


def test_explicit_approved_distribution_action_is_separate(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment, _, original = build_to_publication(engine)
    segments = thread_segments("3234567890")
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
            "distribution_action_id": "DIST-002",
        }
    )
    separate = engine.record_publication(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "x_post_id": "3234567890",
            "x_url": "https://x.com/vedant/status/3234567890",
            "published_at": T0,
            "final_text": "Approved final",
            "format": "thread",
            "thread_segments": segments,
            "media_manifest": NO_MEDIA_MANIFEST,
            "approval_id": approval["id"],
            "distribution_action_id": "DIST-002",
        }
    )
    assert separate["distribution_action_id"] == "DIST-002"
    assert engine.store.get("experiment", experiment["id"])["publication_id"] == original["id"]


def test_confirmed_publication_record_cannot_be_revised(tmp_path):
    engine = XContentEngine(tmp_path)
    _, _, _, publication = build_to_publication(engine)
    changed = {key: value for key, value in publication.items() if not key.startswith("_")}
    changed["x_url"] = "https://x.com/vedant/status/9999999999"
    with pytest.raises(ValueError, match="immutable"):
        engine.store.append("publication", changed)
