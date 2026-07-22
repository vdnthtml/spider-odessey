from __future__ import annotations

import math

import pytest

from app.domain.scoring import (
    evidence_confidence,
    harmonic_bet_strength,
    manipulation_risk,
    opportunity_strength,
    persistence_score,
    source_diversity,
    trend_strength,
)
from app.reason_codes import ReasonCode


@pytest.mark.parametrize("left,right", [(0, 0), (0, 100), (100, 100), (63.2, 71.9)])
def test_harmonic_bet_strength_formula_and_range(left: float, right: float) -> None:
    actual = harmonic_bet_strength(left, right)
    expected = 0 if left + right == 0 else 2 * left * right / (left + right)
    assert actual == pytest.approx(expected)
    assert 0 <= actual <= 100


def test_packet_weighted_score_formulas() -> None:
    assert trend_strength(80, 70, 60, 50, 90) == pytest.approx(71.0)
    assert opportunity_strength(80, 60, 70, 50) == pytest.approx(70.0)
    assert persistence_score(0.75, 0.75, 1.0) == pytest.approx(80.0)


def test_confidence_is_geometric_mean_penalized_by_manipulation() -> None:
    values = (0.8, 0.9, 0.8, 0.75, 0.7, 0.9)
    expected = math.prod(values) ** (1 / 6) * 0.9
    assert evidence_confidence(*values, manipulation=0.1) == pytest.approx(expected)
    assert evidence_confidence(1, 1, 1, 1, 0, 1, manipulation=0) == 0


def test_manipulation_formula_and_source_entropy() -> None:
    assert manipulation_risk(1, 0.5, 0.5, 1) == pytest.approx(0.8)
    diversity = source_diversity([1, 1, 1, 1])
    assert diversity.family_count == 4
    assert diversity.effective_count == pytest.approx(4)
    assert diversity.normalized == pytest.approx(1)
    single = source_diversity([12])
    assert single.normalized == 0
    assert single.effective_count == pytest.approx(1)


def test_scores_reject_values_outside_declared_ranges() -> None:
    with pytest.raises(ValueError):
        trend_strength(101, 0, 0, 0, 0)
    with pytest.raises(ValueError):
        evidence_confidence(1, 1, 1, 1, 1, 1, manipulation=-0.1)


def test_reason_codes_are_stable_namespaced_values() -> None:
    assert ReasonCode.MOVEMENT_VELOCITY_HIGH.value == "MOVEMENT_VELOCITY_HIGH"
    assert ReasonCode.MANIPULATION_RISK_HIGH.value == "MANIPULATION_RISK_HIGH"
    assert len(ReasonCode) == 30
