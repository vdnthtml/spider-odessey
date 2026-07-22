from __future__ import annotations

from app.connectors.fixture import FixtureConnector
from app.domain.engine import DemandEngine


def test_pack_replay_preserves_fixture_order_and_hash() -> None:
    engine = DemandEngine()
    first = engine.evaluate_pack(FixtureConnector().load_pack())
    second = engine.evaluate_pack(FixtureConnector().load_pack())

    assert [item.fixture_id for item in first.results] == [
        f"FX-{index:02d}" for index in range(1, 19)
    ]
    assert first.output_hash == second.output_hash


def test_trend_without_pain_stays_watch() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-04"))

    assert result.movement is not None
    assert result.pain_cluster is None
    assert result.bet is not None
    assert result.bet.state == "watch"
    assert "NO_OBSERVED_PROBLEM" in result.bet.reason_codes


def test_pain_without_trend_stays_watch_without_fabricated_trend_score() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-03"))

    assert result.movement is None
    assert result.pain_cluster is not None
    assert result.bet is not None
    assert result.bet.state == "watch"
    assert result.bet.trend_strength == 0


def test_partial_outage_remains_unknown_and_hold() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-10"))

    assert result.run_state == "partial"
    assert result.coverage_state == "partial"
    assert None in result.native_series["source:jobs"]
    assert result.bet is not None and result.bet.state == "hold"


def test_strong_overlap_ranks_as_candidate_not_approval() -> None:
    result = DemandEngine().evaluate(FixtureConnector().load("FX-01"))

    assert result.bet is not None
    assert result.bet.state == "candidate"
    assert result.bet.bet_strength >= 60
    assert result.bet.state != "approved"
