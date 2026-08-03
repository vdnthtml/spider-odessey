import pytest

from x_content_os.engine import XContentEngine
from x_content_os.validation import NO_MEDIA_MANIFEST

from .helpers import T0, build_to_champion, thread_segments


def _approved(engine, experiment, segments, media_manifest=NO_MEDIA_MANIFEST):
    return engine.create_approval(
        {
            "experiment_id": experiment["id"],
            "selected_route_id": "route_2",
            "final_text": "Approved final",
            "thread_segments": segments,
            "media_manifest": media_manifest,
            "approver": "Vedant",
            "policy_version": "P02-v1",
            "approved_at": T0,
        }
    )


def test_publication_without_exact_p02_approval_fails(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    with pytest.raises(KeyError, match="approval"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": T0,
                "final_text": "Approved final",
                "format": "thread",
                "thread_segments": segments,
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": "missing",
            }
        )


def test_changed_text_invalidates_approval(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    approval = _approved(engine, experiment, segments)
    changed = thread_segments(root_text="Changed final")
    with pytest.raises(ValueError, match="copy_hash"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": T0,
                "final_text": "Changed final",
                "format": "thread",
                "thread_segments": changed,
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": approval["id"],
            }
        )


def test_changed_media_invalidates_approval(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    approval = _approved(engine, experiment, segments)
    media = {
        "kind": "media",
        "media": [
            {"asset_id": "image-1", "sha256": "a" * 64, "mime_type": "image/png"}
        ],
    }
    with pytest.raises(ValueError, match="media_manifest_hash"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": T0,
                "final_text": "Approved final",
                "format": "thread",
                "thread_segments": segments,
                "media_manifest": media,
                "approval_id": approval["id"],
            }
        )


def test_approval_for_one_route_cannot_authorize_another(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    approval = _approved(engine, experiment, segments)
    with pytest.raises(ValueError, match="selected champion"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_1",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": T0,
                "final_text": "Approved final",
                "format": "standalone",
                "media_manifest": NO_MEDIA_MANIFEST,
                "approval_id": approval["id"],
            }
        )


def test_no_media_is_bound_explicitly(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    approval = _approved(engine, experiment, thread_segments(), NO_MEDIA_MANIFEST)
    assert approval["media_manifest"] == {"kind": "no_media", "media": []}


def test_omitted_media_manifest_is_rejected(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    with pytest.raises(ValueError, match="media_manifest"):
        engine.create_approval(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "final_text": "Approved final",
                "thread_segments": thread_segments(),
                "approver": "Vedant",
                "policy_version": "P02-v1",
                "approved_at": T0,
            }
        )


def test_publication_cannot_omit_media_manifest_after_explicit_approval(tmp_path):
    engine = XContentEngine(tmp_path)
    _, experiment = build_to_champion(engine)
    segments = thread_segments()
    approval = _approved(engine, experiment, segments, NO_MEDIA_MANIFEST)
    with pytest.raises(ValueError, match="media_manifest"):
        engine.record_publication(
            {
                "experiment_id": experiment["id"],
                "selected_route_id": "route_2",
                "x_post_id": "1234567890",
                "x_url": "https://x.com/vedant/status/1234567890",
                "published_at": T0,
                "final_text": "Approved final",
                "format": "thread",
                "thread_segments": segments,
                "approval_id": approval["id"],
            }
        )
