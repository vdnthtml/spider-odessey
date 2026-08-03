"""Fail-closed exact approval-binding checks."""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from typing import Any


def _parse_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        raise ValueError("approval timestamps must be timezone-aware")
    return parsed.astimezone(UTC)


@dataclass(frozen=True)
class ApprovalContext:
    tenant_id: str
    payload_hash: str
    target_hash: str
    policy_hash: str
    grant_hash: str
    actor_id: str
    economic_amount: str
    evaluated_at: datetime

    @classmethod
    def from_intent(cls, intent: dict[str, Any]) -> ApprovalContext:
        return cls(
            tenant_id=str(intent["tenant_id"]),
            payload_hash=str(intent["payload_hash"]),
            target_hash=str(intent["target_hash"]),
            policy_hash=str(intent["policy_hash"]),
            grant_hash=str(intent["grant_hash"]),
            actor_id=str(intent["approved_by_actor_id"]),
            economic_amount=str(intent["economic_cap"]),
            evaluated_at=_parse_time(str(intent["created_at"])),
        )

    def replace(self, **changes: Any) -> ApprovalContext:
        return replace(self, **changes)


def approval_reason_codes(intent: dict[str, Any], context: ApprovalContext) -> list[str]:
    checks = (
        (context.tenant_id != intent.get("tenant_id"), "WRONG_TENANT"),
        (context.payload_hash != intent.get("payload_hash"), "APPROVAL_PAYLOAD_CHANGED"),
        (context.target_hash != intent.get("target_hash"), "APPROVAL_TARGET_CHANGED"),
        (context.policy_hash != intent.get("policy_hash"), "APPROVAL_POLICY_CHANGED"),
        (context.grant_hash != intent.get("grant_hash"), "APPROVAL_GRANT_CHANGED"),
        (context.actor_id != intent.get("approved_by_actor_id"), "APPROVAL_ACTOR_MISMATCH"),
    )
    reasons = [code for failed, code in checks if failed]
    try:
        if context.evaluated_at >= _parse_time(str(intent["approval_expires_at"])):
            reasons.append("APPROVAL_EXPIRED")
    except (KeyError, TypeError, ValueError):
        reasons.append("APPROVAL_EXPIRY_INVALID")
    try:
        if Decimal(context.economic_amount) > Decimal(str(intent["economic_cap"])):
            reasons.append("CAP_BREACH")
    except (InvalidOperation, KeyError, TypeError):
        reasons.append("ECONOMIC_CAP_INVALID")
    return reasons
