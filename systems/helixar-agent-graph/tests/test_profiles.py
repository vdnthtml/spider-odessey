from pathlib import Path

import pytest

from helixar_graph.profiles import SystemProfile, load_profile


ROOT = Path(__file__).resolve().parents[1]


def test_real_profiles_load_and_preserve_platform_routes():
    linkedin = load_profile(ROOT / "profiles/linkedin.json")
    x = load_profile(ROOT / "profiles/x.json")
    assert linkedin.formats[0] == "proof_gallery"
    assert x.formats == ("standalone", "thread", "reply")
    assert linkedin.graph_version == x.graph_version
    assert linkedin.approval_required and x.approval_required
    assert {item["name"] for item in linkedin.context_sources} == {
        "market_radar",
        "owner_decisions",
        "source_registry",
    }
    assert {item["name"] for item in x.context_sources} == {
        "sources",
        "experiments",
        "publications",
        "analytics",
        "outcome_reviews",
        "decisions",
    }


def test_profile_rejects_unbounded_threshold(tmp_path):
    with pytest.raises(ValueError, match="quality_threshold"):
        SystemProfile.from_dict(
            {
                "system": "bad",
                "workflow": "bad",
                "graph_version": "v1",
                "formats": ["one"],
                "quality_threshold": 1.5,
                "approval_required": True,
                "max_revisions": 1,
                "authority_boundary": "none",
                "source_entity_order": [],
            },
            tmp_path / "bad.json",
        )
