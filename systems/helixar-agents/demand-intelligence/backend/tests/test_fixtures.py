from __future__ import annotations

import json

import pytest

from app.connectors.fixture import FixtureConnector
from app.domain.engine import DemandEngine
from app.fixtures import EXPECTED_FIXTURES


@pytest.mark.parametrize("fixture_id", sorted(EXPECTED_FIXTURES))
def test_fx_01_through_fx_18_acceptance_oracle(fixture_id: str) -> None:
    expected = EXPECTED_FIXTURES[fixture_id]
    result = DemandEngine().evaluate(FixtureConnector().load(fixture_id))
    assert result.state == expected.state
    assert set(expected.reason_codes) <= set(result.reason_codes)
    assert result.provenance_coverage == expected.provenance_coverage


def test_fx01_is_strong_overlap_with_complete_provenance() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-01"))
    assert result.bet is not None
    assert result.bet.state == "candidate"
    assert result.bet.trend_strength >= 60
    assert result.bet.opportunity_strength >= 60
    assert result.bet.evidence_confidence >= 0.60
    assert len(result.bet.evidence_ids) == len(set(result.bet.evidence_ids))
    assert all(
        result.resolve_evidence(eid).terms_status == "allow" for eid in result.bet.evidence_ids
    )


def test_dedupe_syndication_and_hiring_reposts_do_not_fake_independence() -> None:
    syndicated = DemandEngine().evaluate(FixtureConnector().load("FX-05"))
    hiring = DemandEngine().evaluate(FixtureConnector().load("FX-15"))
    assert syndicated.accepted_evidence_count == 1
    assert syndicated.independent_family_count == 1
    assert "MOVEMENT_CROSS_SOURCE" not in syndicated.reason_codes
    assert hiring.independent_family_count == 1
    assert hiring.unique_actor_count == 1


def test_aliases_merge_but_homonyms_do_not() -> None:
    alias = DemandEngine().evaluate(FixtureConnector().load("FX-06"))
    ambiguous = DemandEngine().evaluate(FixtureConnector().load("FX-07"))
    assert alias.topic_ids == ["topic:browser-agent"]
    assert len(alias.alias_receipts) == 3
    assert len(ambiguous.topic_ids) == 2
    assert "TOPIC_AMBIGUOUS" in ambiguous.reason_codes


def test_outage_missingness_is_unknown_not_zero() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-10"))
    assert result.run_state == "partial"
    assert result.coverage_state == "partial"
    assert result.missing_bins == ["source:jobs/2026-W26", "source:jobs/2026-W27"]
    assert None in result.native_series["source:jobs"]


def test_manipulation_and_terms_gates_remove_contributions() -> None:
    manipulation = DemandEngine().evaluate(FixtureConnector().load("FX-11"))
    restricted = DemandEngine().evaluate(FixtureConnector().load("FX-12"))
    assert manipulation.manipulation_risk >= 0.4
    assert manipulation.state == "quarantined"
    assert restricted.accepted_evidence_count == 0
    assert restricted.score_contributing_evidence_ids == []


def test_tombstone_removes_display_text_and_future_score_contribution() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-18"))
    evidence = result.all_evidence[0]
    assert evidence.deletion_status == "tombstoned"
    assert evidence.title is None and evidence.minimal_excerpt is None
    assert evidence.content_hash
    assert evidence.evidence_id not in result.score_contributing_evidence_ids
    assert result.tombstone_receipt_id is not None


def test_replay_has_stable_order_ids_and_hash() -> None:
    engine = DemandEngine()
    first = engine.evaluate_pack(FixtureConnector().load_pack())
    second = engine.evaluate_pack(FixtureConnector().load_pack())
    assert [item.bet.bet_id if item.bet else None for item in first.results] == [
        item.bet.bet_id if item.bet else None for item in second.results
    ]
    assert first.output_hash == second.output_hash
    assert json.dumps(first.model_dump(mode="json"), sort_keys=True) == json.dumps(
        second.model_dump(mode="json"), sort_keys=True
    )


def test_every_displayed_bet_has_resolvable_permitted_provenance() -> None:
    pack = DemandEngine().evaluate_pack(FixtureConnector().load_pack())
    for result in pack.results:
        if result.bet is None:
            continue
        linked = result.bet.evidence_ids + result.bet.counterevidence_ids
        if result.state in {"quarantined", "expired"} or result.tombstone_receipt_id:
            # Denied, manipulated, stale-only and tombstoned evidence may not be displayed.
            continue
        assert linked
        for evidence_id in linked:
            evidence = result.resolve_evidence(evidence_id)
            assert evidence.canonical_url.startswith("https://fixture.example.invalid/")
            assert evidence.source_id and evidence.source_family_id
            assert evidence.terms_status == "allow"
            assert evidence.fixture_or_live == "fixture"
