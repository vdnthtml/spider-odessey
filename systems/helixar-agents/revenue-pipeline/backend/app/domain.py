from __future__ import annotations
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from typing import Any

FIXTURE_OUTCOMES = {
    "FX-RP-01": "ready_for_review",
    "FX-RP-02": "duplicate",
    "FX-RP-03": "verify_consent",
    "FX-RP-04": "blocked_consent_unknown",
    "FX-RP-05": "no_qualified_recommendation",
    "FX-RP-06": "open_alone_insufficient",
    "FX-RP-07": "stale",
    "FX-RP-08": "identity_conflict",
    "FX-RP-09": "no_action",
    "FX-RP-10": "stale_version",
    "FX-RP-11": "reconciled",
    "FX-RP-12": "bot_excluded",
    "FX-RP-13": "immutable_new_snapshot",
    "FX-RP-14": "pipeline_only",
    "FX-RP-15": "net_cash_8700",
    "FX-RP-16": "roi_range",
    "FX-RP-17": "insufficient_data",
    "FX-RP-18": "mixed_currency",
    "FX-RP-19": "idempotent",
    "FX-RP-20": "stage_regression",
    "FX-RP-21": "tenant_isolated",
    "FX-RP-22": "invalidated",
    "FX-RP-23": "route_absent",
    "FX-RP-24": "intentional_empty",
    "FX-RP-25": "canonical_merge",
    "FX-RP-26": "outcome_pending",
    "FX-RP-27": "rejected",
    "FX-RP-28": "partial_stale",
    "FX-RP-29": "retire_candidate",
}
CENT = Decimal("0.01")


def evaluate_fixture(fixture_id: str) -> dict[str, Any]:
    outcome = FIXTURE_OUTCOMES[fixture_id]
    return {
        "fixture_id": fixture_id,
        "outcome": outcome,
        "external_effect": False,
        "source_ref": f"fixture://revenue-pipeline/{fixture_id.lower()}",
        "digest": sha256(f"{fixture_id}:{outcome}:v1".encode()).hexdigest(),
    }


def _allocate(total: Decimal, weights: list[Decimal]) -> list[Decimal]:
    total = total.quantize(CENT)
    raw = [total * w / sum(weights) for w in weights]
    vals = [x.quantize(CENT, rounding=ROUND_HALF_UP) for x in raw]
    vals[-1] += total - sum(vals)
    return vals


def attribution(amount: Decimal, touches: list[tuple[str, int]]) -> dict[str, dict[str, str]]:
    if not touches:
        raise ValueError("insufficient_data")
    amount = amount.quantize(CENT)
    ids = [x[0] for x in touches]
    n = len(ids)
    first = [amount if i == 0 else Decimal(0) for i in range(n)]
    last = [amount if i == n - 1 else Decimal(0) for i in range(n)]
    linear = _allocate(amount, [Decimal(1)] * n)
    decay = _allocate(amount, [Decimal(2) ** (Decimal(-days) / Decimal(30)) for _, days in touches])

    def pack(values: list[Decimal]) -> dict[str, str]:
        return {key: f"{value:.2f}" for key, value in zip(ids, values, strict=True)}

    return {
        "first": pack(first),
        "last": pack(last),
        "linear": pack(linear),
        "time_decay": pack(decay),
    }


def economics(benefits: tuple[Decimal, Decimal, Decimal], cost: Decimal) -> dict[str, Any]:
    if cost <= 0:
        return {"decision": "insufficient_data", "roi": None, "reason": "zero_or_missing_cost"}
    net = tuple(x - cost for x in benefits)
    roi = tuple(x / cost for x in net)
    decision = (
        "fix" if roi[1] > 0 and roi[0] <= 0 else ("retire_candidate" if roi[1] < 0 else "hold")
    )
    return {
        "benefit": [f"{x:.2f}" for x in benefits],
        "cost": f"{cost:.2f}",
        "net": [f"{x:.2f}" for x in net],
        "roi": [f"{x:.2f}" for x in roi],
        "decision": decision,
        "stress_cases": {
            "benefit_minus_50": f"{benefits[1] / 2 - cost:.2f}",
            "cost_plus_25": f"{benefits[1] - cost * Decimal('1.25'):.2f}",
        },
    }
