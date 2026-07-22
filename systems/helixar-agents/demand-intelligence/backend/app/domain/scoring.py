"""Pure, deterministic score functions. No function in this module performs I/O."""

from __future__ import annotations

import math
from collections.abc import Iterable
from dataclasses import dataclass


@dataclass(frozen=True)
class Diversity:
    family_count: int
    effective_count: float
    normalized: float


def _check(values: Iterable[float], upper: float = 100.0) -> None:
    if any(value < 0 or value > upper for value in values):
        raise ValueError(f"inputs must be in [0, {upper:g}]")


def trend_strength(
    velocity: float, persistence: float, novelty: float, diversity: float, freshness: float
) -> float:
    _check((velocity, persistence, novelty, diversity, freshness))
    return (
        0.35 * velocity + 0.25 * persistence + 0.15 * novelty + 0.15 * diversity + 0.10 * freshness
    )


def opportunity_strength(pain: float, spend: float, headroom: float, reachability: float) -> float:
    _check((pain, spend, headroom, reachability))
    return 0.45 * pain + 0.25 * spend + 0.20 * headroom + 0.10 * reachability


def persistence_score(
    support_fraction: float, longest_run_ratio: float, direction_consistency: float
) -> float:
    _check((support_fraction, longest_run_ratio, direction_consistency), 1)
    return 100 * (0.50 * support_fraction + 0.30 * longest_run_ratio + 0.20 * direction_consistency)


def harmonic_bet_strength(trend: float, opportunity: float) -> float:
    _check((trend, opportunity))
    return 0.0 if trend + opportunity == 0 else 2 * trend * opportunity / (trend + opportunity)


def manipulation_risk(
    duplicate_share: float,
    author_concentration: float,
    domain_concentration: float,
    coordination_density: float,
) -> float:
    _check((duplicate_share, author_concentration, domain_concentration, coordination_density), 1)
    return (
        0.30 * duplicate_share
        + 0.20 * author_concentration
        + 0.20 * domain_concentration
        + 0.30 * coordination_density
    )


def evidence_confidence(
    coverage: float,
    freshness: float,
    quality: float,
    agreement: float,
    independence: float,
    sufficiency: float,
    *,
    manipulation: float,
) -> float:
    values = (coverage, freshness, quality, agreement, independence, sufficiency)
    _check(values, 1)
    _check((manipulation,), 1)
    if any(value == 0 for value in values):
        return 0.0
    return math.prod(values) ** (1 / len(values)) * (1 - manipulation)


def source_diversity(family_contributions: list[int]) -> Diversity:
    if not family_contributions or any(value <= 0 for value in family_contributions):
        raise ValueError("family contributions must be positive")
    total = sum(family_contributions)
    shares = [value / total for value in family_contributions]
    entropy = -sum(share * math.log(share) for share in shares)
    count = len(shares)
    normalized = 0.0 if count == 1 else entropy / math.log(count)
    return Diversity(count, math.exp(entropy), normalized)
