"""Signed synthetic FX-01..FX-18 oracle and scenario definitions.

The records contain only example.invalid URLs, synthetic text and fixed UTC times.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from pydantic import BaseModel, ConfigDict, Field

ANCHOR = datetime(2026, 7, 12, 12, tzinfo=UTC)


class RawFixtureEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    evidence_id: str
    source_id: str
    source_family_id: str
    source_native_id: str
    actor_hash: str
    fingerprint: str
    title: str
    excerpt: str
    published_at: datetime
    terms_status: str = "allow"
    deleted: bool = False
    is_counterevidence: bool = False


class FixtureScenario(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    fixture_id: str
    topic_ids: list[str]
    topic_label: str
    persona: str = "growth-operator"
    problem: str = "Repeated costly manual demand research"
    aliases: list[str] = Field(default_factory=list)
    evidence: list[RawFixtureEvidence]
    native_series: dict[str, list[int | None]]
    has_movement: bool = True
    has_pain: bool = True
    velocity: float = 85
    acceleration: float = 70
    persistence: float = 80
    novelty: float = 70
    freshness: float = 90
    pain: float = 85
    spend: float = 75
    headroom: float = 75
    saturation: float = 35
    reachability: float = 80
    workaround_rate: float = 0.7
    blocker_rate: float = 0.4
    confidence_inputs: tuple[float, float, float, float, float, float] = (
        0.9,
        0.9,
        0.9,
        0.85,
        0.85,
        0.9,
    )
    manipulation_components: tuple[float, float, float, float] = (0.05, 0.1, 0.1, 0.05)
    explicit_spend: bool = True
    baseline_sufficient: bool = True
    outage: bool = False
    ambiguous: bool = False
    conflict: bool = False
    stale: bool = False
    saturation_unresolved: bool = False
    no_problem: bool = False
    human_rejected: bool = False
    tombstone_receipt_id: str | None = None


@dataclass(frozen=True)
class ExpectedFixture:
    state: str
    reason_codes: tuple[str, ...]
    provenance_coverage: float = 1.0


def _records(
    fx: str,
    *,
    count: int = 7,
    families: int = 4,
    actors: int | None = None,
    same_fingerprint: bool = False,
    same_family: bool = False,
    source_ids: list[str] | None = None,
    terms: str = "allow",
    stale: bool = False,
    deleted: bool = False,
    counters: int = 0,
) -> list[RawFixtureEvidence]:
    output: list[RawFixtureEvidence] = []
    actor_count = actors or count
    for index in range(count):
        family_index = 0 if same_family else index % families
        source_id = (
            source_ids[index % len(source_ids)]
            if source_ids
            else f"fixture-source-{family_index + 1}"
        )
        published = ANCHOR - (timedelta(days=240 + index) if stale else timedelta(days=index))
        output.append(
            RawFixtureEvidence(
                evidence_id=f"evidence:{fx.lower()}:{index + 1:02d}",
                source_id=source_id,
                source_family_id=(
                    "family:one-owner" if same_family else f"family:{family_index + 1}"
                ),
                source_native_id=f"{fx.lower()}-native-{index + 1}",
                actor_hash=f"actor:{index % actor_count + 1:02d}",
                fingerprint=(
                    f"fingerprint:{fx.lower()}:same"
                    if same_fingerprint
                    else f"fingerprint:{fx.lower()}:{index + 1}"
                ),
                title=f"Synthetic {fx} evidence {index + 1}",
                excerpt=(
                    "Synthetic fixture excerpt describing movement, buyer pain, and a workaround."
                ),
                published_at=published,
                terms_status=terms,
                deleted=deleted,
                is_counterevidence=index >= count - counters,
            )
        )
    return output


def _series(families: int = 4) -> dict[str, list[int | None]]:
    return {f"family:{index + 1}": [1, 3, 6, 10] for index in range(families)}


def build_scenarios() -> dict[str, FixtureScenario]:
    scenarios: dict[str, FixtureScenario] = {}

    def add(fx: str, **values: object) -> None:
        defaults: dict[str, object] = {
            "fixture_id": fx,
            "topic_ids": [f"topic:{fx.lower()}"],
            "topic_label": f"Synthetic topic {fx}",
            "evidence": _records(fx),
            "native_series": _series(),
        }
        defaults.update(values)
        scenarios[fx] = FixtureScenario.model_validate(defaults)

    add("FX-01", topic_ids=["topic:demand-workflow"])
    add(
        "FX-02",
        evidence=_records("FX-02", count=3, families=1, same_family=True),
        native_series={"family:one-owner": [1, 14, 1, 1]},
        has_pain=False,
        persistence=20,
        explicit_spend=False,
    )
    add("FX-03", has_movement=False, native_series={}, explicit_spend=False)
    add("FX-04", has_pain=False, no_problem=True, explicit_spend=False)
    add(
        "FX-05",
        evidence=_records(
            "FX-05", count=12, families=1, actors=1, same_fingerprint=True, same_family=True
        ),
        native_series={"family:one-owner": [1, 2, 2, 2]},
        has_pain=False,
        persistence=40,
        explicit_spend=False,
    )
    add(
        "FX-06",
        topic_ids=["topic:browser-agent"],
        aliases=["AI browser agent", "browser-use agent", "renamed browser product"],
    )
    add(
        "FX-07",
        topic_ids=["topic:software-agent-memory", "topic:sales-rep-memory"],
        aliases=["agent memory"],
        ambiguous=True,
    )
    add("FX-08", conflict=True, evidence=_records("FX-08", count=8, counters=2))
    add("FX-09", stale=True, freshness=5, evidence=_records("FX-09", stale=True))
    outage_series = _series(3)
    outage_series["source:jobs"] = [2, None, None, 3]
    add("FX-10", outage=True, native_series=outage_series)
    add(
        "FX-11",
        evidence=_records("FX-11", count=15, families=1, actors=2, same_family=True),
        manipulation_components=(0.9, 0.9, 0.9, 0.95),
    )
    add(
        "FX-12",
        evidence=_records(
            "FX-12",
            count=2,
            families=2,
            source_ids=["product-hunt", "reddit"],
            terms="deny",
        ),
        native_series={},
        has_movement=False,
        has_pain=False,
        explicit_spend=False,
    )
    add(
        "FX-13",
        evidence=_records("FX-13", count=3, families=3),
        native_series={"family:1": [8], "family:2": [9], "family:3": [7]},
        baseline_sufficient=False,
    )
    add("FX-14", saturation=90, headroom=45, saturation_unresolved=True)
    add(
        "FX-15",
        evidence=_records(
            "FX-15", count=3, families=1, actors=1, same_fingerprint=True, same_family=True
        ),
        native_series={"family:one-owner": [1, 2, 3, 3]},
        has_pain=False,
        explicit_spend=False,
    )
    add("FX-16", topic_ids=["topic:approval-idempotency"])
    add("FX-17", topic_ids=["topic:wrong-persona"], human_rejected=True)
    add(
        "FX-18",
        evidence=_records("FX-18", count=1, families=1, actors=1, deleted=True),
        native_series={"family:1": [1, 1, 1, 1]},
        has_pain=False,
        tombstone_receipt_id="tombstone-receipt:fx-18",
        explicit_spend=False,
    )
    return scenarios


SCENARIOS = build_scenarios()
EXPECTED_FIXTURES: dict[str, ExpectedFixture] = {
    "FX-01": ExpectedFixture(
        "candidate",
        (
            "MOVEMENT_VELOCITY_HIGH",
            "MOVEMENT_PERSISTENT",
            "PAIN_REPEATED",
            "WORKAROUND_OBSERVED",
            "SPEND_INTENT_EXPLICIT",
        ),
    ),
    "FX-02": ExpectedFixture("watch", ("SINGLE_SOURCE_ONLY",)),
    "FX-03": ExpectedFixture("watch", ("PAIN_REPEATED",)),
    "FX-04": ExpectedFixture("watch", ("NO_OBSERVED_PROBLEM",)),
    "FX-05": ExpectedFixture("watch", ("SINGLE_SOURCE_ONLY",)),
    "FX-06": ExpectedFixture("candidate", ("MOVEMENT_CROSS_SOURCE", "PAIN_REPEATED")),
    "FX-07": ExpectedFixture("watch", ("TOPIC_AMBIGUOUS",)),
    "FX-08": ExpectedFixture("hold", ("CONFLICTING_EVIDENCE",)),
    "FX-09": ExpectedFixture("expired", ("STALE_EVIDENCE", "EXPIRED_EVIDENCE_ONLY")),
    "FX-10": ExpectedFixture("hold", ("SOURCE_OUTAGE_PARTIAL",)),
    "FX-11": ExpectedFixture("quarantined", ("MANIPULATION_RISK_HIGH",)),
    "FX-12": ExpectedFixture("quarantined", ("TERMS_RESTRICTED",)),
    "FX-13": ExpectedFixture("watch", ("LOW_SAMPLE_SIZE", "INSUFFICIENT_BASELINE")),
    "FX-14": ExpectedFixture("hold", ("SATURATION_UNRESOLVED",)),
    "FX-15": ExpectedFixture("watch", ("SINGLE_SOURCE_ONLY",)),
    "FX-16": ExpectedFixture("candidate", ("MOVEMENT_PERSISTENT", "PAIN_REPEATED")),
    "FX-17": ExpectedFixture("rejected", ("HUMAN_REJECTED",)),
    "FX-18": ExpectedFixture("watch", ("LOW_SAMPLE_SIZE",)),
}
