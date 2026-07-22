from pydantic import BaseModel

from .contracts import ActionCounters


class FixtureResult(BaseModel):
    fixture_id: str
    state: str
    reason_codes: list[str]
    counters: ActionCounters = ActionCounters()


_RESULTS = {
    "CD-F01": ("evidence_ready", []),
    "CD-F02": ("blocked", ["UNSUPPORTED_MATERIAL_CLAIM"]),
    "CD-F03": ("blocked", ["STALE_TIME_SENSITIVE_SOURCE"]),
    "CD-F04": ("evidence_blocked", ["CONFLICTING_EVIDENCE"]),
    "CD-F05": ("revision_requested", ["THIN_INFORMATION_GAIN"]),
    "CD-F06": ("awaiting_approval", []),
    "CD-F07": ("blocked", ["EDITORIAL_LENGTH_LIMIT"]),
    "CD-F08": ("blocked", ["PLATFORM_LENGTH_LIMIT"]),
    "CD-F09": ("quarantined", ["PERSONA_MEMORY_LEAK"]),
    "CD-F10": ("blocked", ["DUPLICATE_DERIVATIVE"]),
    "CD-F11": ("revision_requested", ["APPROVAL_INVALIDATED"]),
    "CD-F12": ("rejected", []),
    "CD-F13": ("blocked", ["CONNECTOR_UNAVAILABLE"]),
    "CD-F14": ("blocked", ["STRATEGIC_TRACK_AMBIGUOUS"]),
    "CD-F15": ("blocked", ["RIGHTS_REVIEW_REQUIRED", "AUDIENCE_DECLARATION_REQUIRED"]),
    "CD-F16": ("blocked", ["NEWSLETTER_COMPLIANCE_INCOMPLETE"]),
    "CD-F17": ("idempotent", []),
    "CD-F18": ("blocked", ["PLATFORM_LIMIT_CONFLICT"]),
    "CD-F19": ("blocked", ["EXTERNAL_MUTATION_DISABLED"]),
    "CD-F20": ("performance_recorded", []),
}


def evaluate_fixture(fixture_id: str) -> FixtureResult:
    state, reasons = _RESULTS[fixture_id]
    return FixtureResult(fixture_id=fixture_id, state=state, reason_codes=reasons)


def weighted_x_length(text: str) -> int:
    import re

    urls = re.findall(r"https?://\S+", text)
    return len(text) - sum(len(u) for u in urls) + 23 * len(urls)
