"""Exact action lifecycle from the accepted production architecture."""

from __future__ import annotations

ACTION_STATES = frozenset(
    {
        "DISCOVERED",
        "VERIFIED",
        "PROPOSED",
        "APPROVED",
        "CANCELLED",
        "RESERVED",
        "EXECUTING",
        "RETRY_WAIT",
        "RECONCILING",
        "ESCALATED",
        "RECEIPTED",
        "OBSERVING",
        "MEASURED",
        "ROLLED_BACK",
        "INCONCLUSIVE",
    }
)

ACTION_TRANSITIONS = {
    ("DISCOVERED", "VERIFIED"),
    ("VERIFIED", "PROPOSED"),
    ("PROPOSED", "APPROVED"),
    ("APPROVED", "CANCELLED"),
    ("APPROVED", "RESERVED"),
    ("RESERVED", "EXECUTING"),
    ("EXECUTING", "RETRY_WAIT"),
    ("RETRY_WAIT", "EXECUTING"),
    ("EXECUTING", "RECONCILING"),
    ("EXECUTING", "ESCALATED"),
    ("EXECUTING", "RECEIPTED"),
    ("RECEIPTED", "OBSERVING"),
    ("OBSERVING", "MEASURED"),
    ("OBSERVING", "ROLLED_BACK"),
    ("OBSERVING", "INCONCLUSIVE"),
}


class InvalidTransition(ValueError):
    """Raised when an action attempts an undeclared transition."""


def transition(current: str, target: str) -> str:
    if current not in ACTION_STATES:
        raise InvalidTransition(f"unknown action state: {current}")
    if target not in ACTION_STATES:
        raise InvalidTransition(f"unknown action state: {target}")
    if (current, target) not in ACTION_TRANSITIONS:
        raise InvalidTransition(f"invalid action transition: {current}->{target}")
    return target


def validate_transition_path(path: list[dict[str, str]]) -> list[str]:
    errors: list[str] = []
    previous_target: str | None = None
    for index, item in enumerate(path):
        try:
            source = item["from"]
            target = item["to"]
            if previous_target is not None and source != previous_target:
                errors.append(f"transition[{index}]: discontinuity {previous_target}->{source}")
            transition(source, target)
            previous_target = target
        except (InvalidTransition, KeyError) as exc:
            errors.append(f"transition[{index}]: {exc}")
    return errors
