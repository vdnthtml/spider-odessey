from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any


class ConsentState(StrEnum):
    SUBSCRIBED = "subscribed"
    UNSUBSCRIBED = "unsubscribed"
    UNKNOWN = "unknown"
    NOT_SPECIFIED = "not_specified"


@dataclass(frozen=True)
class Signal:
    signal_id: str
    reliability: Decimal
    identity_confidence: Decimal
    occurred_at: datetime
    half_life_days: int


def recommend(
    signals: list[Signal],
    fit: Decimal,
    evidence_quality: Decimal,
    consent: ConsentState,
    as_of: datetime,
) -> dict[str, Any]:
    if consent is not ConsentState.SUBSCRIBED:
        reason = (
            "blocked_consent_withdrawn"
            if consent is ConsentState.UNSUBSCRIBED
            else "blocked_consent_unknown"
        )
        return {
            "action_type": "verify_consent",
            "state": "policy_blocked",
            "priority_score": Decimal("0"),
            "reason_codes": [reason],
            "external_effect": False,
        }
    strengths: list[Decimal] = []
    freshness_values: list[Decimal] = []
    for signal in signals:
        age_days = Decimal(str((as_of - signal.occurred_at).total_seconds() / 86400))
        freshness = Decimal(2) ** (-age_days / Decimal(signal.half_life_days))
        freshness_values.append(freshness)
        strengths.append(signal.reliability * freshness * signal.identity_confidence)
    intent = Decimal(1)
    for strength in strengths:
        intent *= Decimal(1) - strength
    intent = Decimal(1) - intent
    max_freshness = max(freshness_values, default=Decimal(0))
    urgency = Decimal("0.70")
    priority = Decimal(100) * (
        Decimal("0.35") * intent
        + Decimal("0.25") * fit
        + Decimal("0.15") * urgency
        + Decimal("0.15") * evidence_quality
        + Decimal("0.10") * max_freshness
    )
    priority = priority.quantize(Decimal("0.1"))
    if not signals or intent < Decimal("0.10"):
        return {
            "action_type": "no_action",
            "state": "insufficient_evidence",
            "priority_score": priority,
            "reason_codes": ["weak_signal"],
            "external_effect": False,
        }
    return {
        "action_type": "draft_follow_up",
        "state": "ready_for_review",
        "priority_score": priority,
        "reason_codes": ["consent_current", "evidence_eligible", "simulation_only"],
        "factors": {
            "intent": intent,
            "fit": fit,
            "evidence_quality": evidence_quality,
            "max_freshness": max_freshness,
        },
        "external_effect": False,
    }
