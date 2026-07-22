"""Pure Sherlock, Moriarty and overlap orchestration for synthetic fixture scenarios."""

from __future__ import annotations

import hashlib
import json
from datetime import timedelta
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.contracts import (
    CONTRACT_VERSION,
    DemandBet,
    EvidenceRecord,
    MovementAssessment,
    PainCluster,
    Signal,
)
from app.domain.scoring import (
    evidence_confidence,
    harmonic_bet_strength,
    manipulation_risk,
    opportunity_strength,
    source_diversity,
    trend_strength,
)
from app.fixtures import ANCHOR, FixtureScenario
from app.reason_codes import ReasonCode


def stable_hash(value: Any) -> str:
    serialized = json.dumps(value, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(serialized.encode()).hexdigest()


class AliasReceipt(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    alias: str
    topic_id: str
    receipt_hash: str


class EvaluationResult(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fixture_id: str
    state: str
    run_state: str
    coverage_state: str
    reason_codes: list[str]
    provenance_coverage: float
    accepted_evidence_count: int
    independent_family_count: int
    unique_actor_count: int
    manipulation_risk: float
    topic_ids: list[str]
    alias_receipts: list[AliasReceipt]
    all_evidence: list[EvidenceRecord]
    score_contributing_evidence_ids: list[str]
    native_series: dict[str, list[int | None]]
    missing_bins: list[str]
    tombstone_receipt_id: str | None
    signal: Signal
    movement: MovementAssessment | None
    pain_cluster: PainCluster | None
    bet: DemandBet | None

    def resolve_evidence(self, evidence_id: str) -> EvidenceRecord:
        for evidence in self.all_evidence:
            if evidence.evidence_id == evidence_id:
                return evidence
        raise KeyError(evidence_id)


class PackResult(BaseModel):
    model_config = ConfigDict(extra="forbid")
    contract_version: str = CONTRACT_VERSION
    results: list[EvaluationResult]
    output_hash: str


class DemandEngine:
    """Deterministic domain service. It has no connector, clock, database or network access."""

    def evaluate(self, scenario: FixtureScenario) -> EvaluationResult:
        evidence, accepted = self._normalize_and_dedupe(scenario)
        risk = manipulation_risk(*scenario.manipulation_components)
        if risk >= 0.4:
            accepted = []
        family_counts: dict[str, int] = {}
        for item in accepted:
            family_counts[item.source_family_id] = family_counts.get(item.source_family_id, 0) + 1
        family_count = len(family_counts)
        actors = {item.actor_hash for item in accepted if item.actor_hash}
        diversity = (
            source_diversity(list(family_counts.values())).normalized * 100
            if family_counts
            else 0.0
        )
        reasons = self._reason_codes(scenario, family_count, len(actors), risk)
        counter_ids = [
            raw.evidence_id
            for raw in scenario.evidence
            if raw.is_counterevidence and raw.evidence_id in {item.evidence_id for item in accepted}
        ]
        evidence_ids = [
            item.evidence_id for item in accepted if item.evidence_id not in counter_ids
        ]
        trend = (
            trend_strength(
                scenario.velocity,
                scenario.persistence,
                scenario.novelty,
                diversity,
                scenario.freshness,
            )
            if scenario.has_movement and accepted
            else 0.0
        )
        opportunity = (
            opportunity_strength(
                scenario.pain, scenario.spend, scenario.headroom, scenario.reachability
            )
            if scenario.has_pain and accepted
            else 0.0
        )
        confidence = evidence_confidence(
            *scenario.confidence_inputs,
            manipulation=risk,
        )
        state = self._gate_state(
            scenario,
            family_count=family_count,
            actor_count=len(actors),
            trend=trend,
            opportunity=opportunity,
            confidence=confidence,
            risk=risk,
        )
        movement = self._movement(
            scenario, trend, diversity, risk, evidence_ids, counter_ids, reasons
        )
        pain_cluster = self._pain_cluster(
            scenario, actors, family_counts, evidence_ids, counter_ids, reasons
        )
        bet = self._bet(
            scenario,
            state,
            trend,
            opportunity,
            confidence,
            risk,
            evidence_ids,
            counter_ids,
            reasons,
            movement,
            pain_cluster,
        )
        missing_bins = ["source:jobs/2026-W26", "source:jobs/2026-W27"] if scenario.outage else []
        aliases = [
            AliasReceipt(
                alias=alias,
                topic_id=scenario.topic_ids[0],
                receipt_hash=stable_hash([alias, scenario.topic_ids[0], "alias.v1"]),
            )
            for alias in sorted(scenario.aliases)
        ]
        signal = Signal(
            signal_id=f"signal:{scenario.fixture_id.lower()}",
            topic_id=scenario.topic_ids[0],
            topic_label=scenario.topic_label,
            evidence_ids=evidence_ids,
            source_family_ids=sorted(family_counts),
            window="4-week-fixture",
            native_series_refs=scenario.native_series,
            scope="synthetic-global",
            movement_assessment_id=movement.assessment_id if movement else None,
            trend_strength=trend if movement else None,
            reason_codes=reasons,
            created_at=ANCHOR,
        )
        return EvaluationResult(
            fixture_id=scenario.fixture_id,
            state=state,
            run_state="partial" if scenario.outage else "succeeded",
            coverage_state="partial" if scenario.outage else "complete",
            reason_codes=reasons,
            provenance_coverage=1.0,
            accepted_evidence_count=len(accepted),
            independent_family_count=family_count,
            unique_actor_count=len(actors),
            manipulation_risk=risk,
            topic_ids=sorted(scenario.topic_ids),
            alias_receipts=aliases,
            all_evidence=evidence,
            score_contributing_evidence_ids=evidence_ids,
            native_series=scenario.native_series,
            missing_bins=missing_bins,
            tombstone_receipt_id=scenario.tombstone_receipt_id,
            signal=signal,
            movement=movement,
            pain_cluster=pain_cluster,
            bet=bet,
        )

    def evaluate_pack(self, scenarios: list[FixtureScenario]) -> PackResult:
        results = [
            self.evaluate(scenario)
            for scenario in sorted(scenarios, key=lambda item: item.fixture_id)
        ]
        payload = [result.model_dump(mode="json") for result in results]
        return PackResult(results=results, output_hash=stable_hash(payload))

    @staticmethod
    def _normalize_and_dedupe(
        scenario: FixtureScenario,
    ) -> tuple[list[EvidenceRecord], list[EvidenceRecord]]:
        seen: dict[tuple[str, str], str] = {}
        all_evidence: list[EvidenceRecord] = []
        accepted: list[EvidenceRecord] = []
        for raw in sorted(scenario.evidence, key=lambda item: item.evidence_id):
            key = (raw.source_family_id, raw.fingerprint)
            duplicate_of = seen.get(key)
            if duplicate_of is None:
                seen[key] = raw.evidence_id
            display_allowed = raw.terms_status == "allow" and not raw.deleted
            record = EvidenceRecord(
                evidence_id=raw.evidence_id,
                source_id=raw.source_id,
                source_family_id=raw.source_family_id,
                source_native_id=raw.source_native_id,
                canonical_url=f"https://fixture.example.invalid/{scenario.fixture_id.lower()}/{raw.source_native_id}",
                source_published_at=raw.published_at,
                retrieved_at=ANCHOR,
                actor_hash=raw.actor_hash,
                fingerprint=raw.fingerprint,
                title=raw.title if display_allowed else None,
                minimal_excerpt=raw.excerpt if display_allowed else None,
                content_hash=stable_hash(raw.excerpt),
                topic_id=scenario.topic_ids[0],
                persona=scenario.persona,
                problem=scenario.problem if not scenario.no_problem else None,
                terms_status=raw.terms_status,  # type: ignore[arg-type]
                deletion_status="tombstoned" if raw.deleted else "active",
                duplicate_of=duplicate_of,
                reason_codes=["TERMS_RESTRICTED"] if raw.terms_status != "allow" else [],
            )
            all_evidence.append(record)
            if raw.terms_status == "allow" and not raw.deleted and duplicate_of is None:
                accepted.append(record)
        return all_evidence, accepted

    @staticmethod
    def _reason_codes(
        scenario: FixtureScenario, family_count: int, actor_count: int, risk: float
    ) -> list[str]:
        reasons: set[str] = set()
        if scenario.has_movement and scenario.velocity >= 70:
            reasons.add(ReasonCode.MOVEMENT_VELOCITY_HIGH)
        if scenario.has_movement and scenario.persistence >= 75:
            reasons.add(ReasonCode.MOVEMENT_PERSISTENT)
        if family_count >= 3:
            reasons.add(ReasonCode.MOVEMENT_CROSS_SOURCE)
        if scenario.has_movement and scenario.novelty >= 65:
            reasons.add(ReasonCode.MOVEMENT_NOVEL)
        if scenario.has_pain:
            reasons.add(ReasonCode.PAIN_REPEATED)
            if scenario.blocker_rate > 0:
                reasons.add(ReasonCode.PAIN_BLOCKER_PRESENT)
            if scenario.workaround_rate > 0:
                reasons.add(ReasonCode.WORKAROUND_OBSERVED)
            if scenario.explicit_spend:
                reasons.add(ReasonCode.SPEND_INTENT_EXPLICIT)
            if scenario.headroom >= 60:
                reasons.add(ReasonCode.SOLUTION_HEADROOM_PRESENT)
        if scenario.freshness >= 60 and not scenario.stale:
            reasons.add(ReasonCode.FRESH_EVIDENCE)
        if family_count <= 1:
            reasons.add(ReasonCode.SINGLE_SOURCE_ONLY)
        if actor_count < 5:
            reasons.add(ReasonCode.LOW_SAMPLE_SIZE)
        if not scenario.baseline_sufficient:
            reasons.add(ReasonCode.INSUFFICIENT_BASELINE)
        if scenario.outage:
            reasons.add(ReasonCode.SOURCE_OUTAGE_PARTIAL)
        if scenario.stale:
            reasons.update((ReasonCode.STALE_EVIDENCE, ReasonCode.EXPIRED_EVIDENCE_ONLY))
        if scenario.conflict:
            reasons.update((ReasonCode.CONFLICTING_EVIDENCE, ReasonCode.COUNTEREVIDENCE_MATERIAL))
        if scenario.ambiguous:
            reasons.add(ReasonCode.TOPIC_AMBIGUOUS)
        if scenario.saturation_unresolved:
            reasons.add(ReasonCode.SATURATION_UNRESOLVED)
        if scenario.no_problem:
            reasons.add(ReasonCode.NO_OBSERVED_PROBLEM)
        if risk >= 0.4:
            reasons.add(ReasonCode.MANIPULATION_RISK_HIGH)
        if any(raw.terms_status != "allow" for raw in scenario.evidence):
            reasons.add(ReasonCode.TERMS_RESTRICTED)
        if scenario.human_rejected:
            reasons.add(ReasonCode.HUMAN_REJECTED)
        return sorted(
            reason.value if isinstance(reason, ReasonCode) else reason for reason in reasons
        )

    @staticmethod
    def _gate_state(
        scenario: FixtureScenario,
        *,
        family_count: int,
        actor_count: int,
        trend: float,
        opportunity: float,
        confidence: float,
        risk: float,
    ) -> str:
        if any(raw.terms_status != "allow" for raw in scenario.evidence) or risk >= 0.4:
            return "quarantined"
        if scenario.stale:
            return "expired"
        if scenario.human_rejected:
            return "rejected"
        if scenario.conflict or scenario.outage or scenario.saturation_unresolved:
            return "hold"
        candidate = (
            family_count >= 3
            and actor_count >= 5
            and scenario.baseline_sufficient
            and scenario.has_movement
            and scenario.has_pain
            and trend >= 60
            and opportunity >= 60
            and confidence >= 0.60
            and risk < 0.40
            and not scenario.ambiguous
            and not scenario.no_problem
        )
        return "candidate" if candidate else "watch"

    @staticmethod
    def _movement(
        scenario: FixtureScenario,
        trend: float,
        diversity: float,
        risk: float,
        evidence_ids: list[str],
        counter_ids: list[str],
        reasons: list[str],
    ) -> MovementAssessment | None:
        if not scenario.has_movement:
            return None
        return MovementAssessment(
            assessment_id=f"movement:{scenario.fixture_id.lower()}",
            topic_id=scenario.topic_ids[0],
            velocity=scenario.velocity,
            acceleration=scenario.acceleration,
            persistence=scenario.persistence,
            novelty=scenario.novelty,
            source_diversity=diversity,
            freshness=scenario.freshness,
            trend_strength=trend,
            manipulation_risk=risk,
            evidence_ids=evidence_ids,
            counterevidence_ids=counter_ids,
            reason_codes=reasons,
            feature_vector={
                "velocity": scenario.velocity,
                "persistence": scenario.persistence,
                "novelty": scenario.novelty,
                "diversity": diversity,
                "freshness": scenario.freshness,
            },
        )

    @staticmethod
    def _pain_cluster(
        scenario: FixtureScenario,
        actors: set[str],
        family_counts: dict[str, int],
        evidence_ids: list[str],
        counter_ids: list[str],
        reasons: list[str],
    ) -> PainCluster | None:
        if not scenario.has_pain:
            return None
        return PainCluster(
            cluster_id=f"pain:{scenario.fixture_id.lower()}",
            topic_id=scenario.topic_ids[0],
            persona=scenario.persona,
            problem=scenario.problem,
            member_ids=[f"pain-evidence:{item}" for item in evidence_ids],
            unique_actor_count=len(actors),
            source_family_ids=sorted(family_counts),
            pain_score=scenario.pain,
            workaround_rate=scenario.workaround_rate,
            blocker_rate=scenario.blocker_rate,
            spend_intent=scenario.spend,
            saturation=scenario.saturation,
            headroom=scenario.headroom,
            freshness=scenario.freshness,
            evidence_ids=evidence_ids,
            counterevidence_ids=counter_ids,
            reason_codes=reasons,
        )

    @staticmethod
    def _bet(
        scenario: FixtureScenario,
        state: str,
        trend: float,
        opportunity: float,
        confidence: float,
        risk: float,
        evidence_ids: list[str],
        counter_ids: list[str],
        reasons: list[str],
        movement: MovementAssessment | None,
        pain_cluster: PainCluster | None,
    ) -> DemandBet:
        identity = {
            "fixture_id": scenario.fixture_id,
            "topic_ids": scenario.topic_ids,
            "trend": trend,
            "opportunity": opportunity,
            "confidence": confidence,
            "risk": risk,
            "evidence_ids": evidence_ids,
            "counter_ids": counter_ids,
            "reasons": reasons,
            "state": state,
        }
        return DemandBet(
            bet_id=f"bet:{scenario.fixture_id.lower()}",
            topic_id=scenario.topic_ids[0],
            persona=scenario.persona,
            problem=scenario.problem,
            movement_assessment_id=movement.assessment_id if movement else None,
            pain_cluster_id=pain_cluster.cluster_id if pain_cluster else None,
            trend_strength=trend,
            opportunity_strength=opportunity,
            bet_strength=harmonic_bet_strength(trend, opportunity),
            evidence_confidence=confidence,
            manipulation_risk=risk,
            freshness=scenario.freshness,
            evidence_ids=evidence_ids,
            counterevidence_ids=counter_ids,
            assumptions=["Synthetic fixture oracle; no predictive-accuracy claim."],
            reason_codes=reasons,
            recommended_experiment="Run five consented interviews or one reversible content test.",
            state=state,  # type: ignore[arg-type]
            expires_at=ANCHOR + timedelta(days=30),
            created_at=ANCHOR,
            entity_hash=stable_hash(identity),
            fixture_id=scenario.fixture_id,
        )
