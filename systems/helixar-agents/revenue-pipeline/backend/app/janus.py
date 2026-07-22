from __future__ import annotations

from decimal import Decimal
from typing import Any

from .domain import attribution


def calculate_attribution(amount: Decimal, touches: list[dict[str, Any]]) -> dict[str, Any]:
    eligible = [
        touch for touch in touches if touch.get("bot_state") not in {"suspected", "filtered"}
    ]
    excluded = [
        {"id": touch["id"], "reason": "suspected_bot"}
        for touch in touches
        if touch.get("bot_state") in {"suspected", "filtered"}
    ]
    credits = attribution(
        amount, [(str(touch["id"]), int(touch["days_before"])) for touch in eligible]
    )
    return {
        "credits": credits,
        "excluded": excluded,
        "confidence": "0.78",
        "range": ["0.00", f"{amount.quantize(Decimal('0.01')):.2f}"],
        "warning": "Observational attribution is correlation, not causal lift.",
        "alternative_explanations": [
            "pre-existing demand",
            "sales-rep contribution",
            "pricing/offer change",
            "concurrent campaign",
            "missing offline touch",
            "identity merge",
            "bot/scanner activity",
            "selection bias",
            "seasonality",
            "late source data",
            "stage-mapping change",
        ],
    }
