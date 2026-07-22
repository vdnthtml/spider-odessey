from __future__ import annotations

from decimal import Decimal
from typing import Any


def calculate_economics(
    benefits: tuple[Decimal, Decimal, Decimal],
    costs: list[Decimal],
    benefit_currency: str,
    cost_currency: str,
    *,
    matured: int,
) -> dict[str, Any]:
    if benefit_currency != cost_currency:
        return {"decision": "insufficient_data", "reason": "mixed_currency", "roi": None}
    if not costs or sum(costs) <= 0:
        return {"decision": "insufficient_data", "reason": "zero_or_missing_cost", "roi": None}
    cost = sum(costs)
    net = tuple(value - cost for value in benefits)
    roi = tuple(value / cost for value in net)
    decision = (
        "hold"
        if matured < 30
        else (
            "fix"
            if roi[1] > 0 and roi[0] <= 0
            else ("retire_candidate" if roi[1] < 0 else "scale_candidate")
        )
    )
    return {
        "benefit": [f"{value:.2f}" for value in benefits],
        "cost_total": f"{cost:.2f}",
        "net": [f"{value:.2f}" for value in net],
        "roi": [f"{value:.2f}" for value in roi],
        "decision": decision,
        "reason": "maturity_gate" if matured < 30 else "economics_threshold",
        "stress_cases": {
            "attribution_benefit_minus_50": f"{benefits[1] / 2 - cost:.2f}",
            "direct_cost_plus_25": f"{benefits[1] - cost * Decimal('1.25'):.2f}",
            "human_review_plus_50": "requires_category_allocation",
            "refund_dispute_10_percent": f"{benefits[1] * Decimal('0.90') - cost:.2f}",
            "combined_downside": f"{benefits[1] * Decimal('0.45') - cost * Decimal('1.25'):.2f}",
        },
    }
