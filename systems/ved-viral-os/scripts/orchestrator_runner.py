#!/usr/bin/env python3
"""Ved Viral OS deterministic orchestrator runner.

Pipeline:
  raw_signals.md
  -> parse signals
  -> score through Ved Lens
  -> generate top 10 signal cards
  -> convert top 5 into content briefs
  -> create platform packages
  -> write approval queue

Outputs:
  data/briefs/YYYY-MM-DD/daily_viral_brief.md
  data/content/YYYY-MM-DD/content_packages.json
  data/approval_queue/YYYY-MM-DD/queue.md

This runner is intentionally approval-gated. It never posts, comments, DMs,
likes, shares, reposts, upvotes, creates accounts, or automates engagement.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

REPO = Path(__file__).resolve().parents[1]

APPROVAL_GATE = (
    "DRAFT ONLY — no auto-posting, no comments, no DMs, no likes, no shares, "
    "no reposts, no fake engagement. Ved must approve manually."
)

SIGNATURE_PHRASES = [
    "Artificial credibility",
    "Content is belief transfer",
    "Stop copying the visible layer",
    "Follow the incentive",
    "The product is not always the product",
    "AI makes average execution free",
    "The bottleneck moved from labor to judgment",
    "Structural virality is not views. It is transmission",
    "Copy the trust path, not the feature",
    "Marketing is becoming an operating system",
    "Humans own taste. Agents own execution",
    "No one gave me legitimacy, so I built a lens",
]

PILLAR_SERIES = {
    "The Bullshit Audit": "The Bullshit Audit",
    "Future Beliefs": "Nobody Asked, But Here's What's Actually Happening",
    "Structural Virality": "Structural Virality Files",
    "Founder Reality": "Founder Reality Logs",
    "Systems Behind Success": "Incentive Map",
    "Independent Thinking": "Copy This, Not That",
}

PILLAR_CORE_BELIEF = {
    "The Bullshit Audit": "The interesting part is rarely the headline. It is the credibility system underneath it.",
    "Future Beliefs": "AI adoption is moving from capability demos to trust, workflow, and accountability.",
    "Structural Virality": "People do not carry information. They carry language that signals identity.",
    "Founder Reality": "Founders lose when they personalize what they should analyze.",
    "Systems Behind Success": "The visible product is usually less important than the system that made people believe it.",
    "Independent Thinking": "Most people copy conclusions instead of building a lens.",
}

PILLAR_MEMORABLE = {
    "The Bullshit Audit": "The headline is the visible layer. The credibility stack is the game.",
    "Future Beliefs": "The bottleneck moved from capability to trust.",
    "Structural Virality": "A phrase travels farther than a post.",
    "Founder Reality": "Rejection is painful data, not identity.",
    "Systems Behind Success": "Copy the system, not the screen.",
    "Independent Thinking": "Borrowed conclusions make dead content.",
}

PLATFORM_PRIORITY = {
    "The Bullshit Audit": ["x", "linkedin", "instagram"],
    "Future Beliefs": ["linkedin", "instagram", "x"],
    "Structural Virality": ["instagram", "x", "linkedin"],
    "Founder Reality": ["instagram", "linkedin", "x"],
    "Systems Behind Success": ["linkedin", "x", "instagram"],
    "Independent Thinking": ["x", "instagram", "linkedin"],
}

RISK_WORDS = re.compile(r"fraud|scam|lawsuit|accused|illegal|criminal|misinformation|politic|election", re.I)
FUNDING_WORDS = re.compile(r"\braise[s]?\b|\braised\b|\bfunding\b|\bvaluation\b|\bseries [abc]\b|\bsecures \$|\braises \$|\braised \$", re.I)
AGENT_WORDS = re.compile(r"agent|workflow|automation|slackbot|desktop|cowork|coding", re.I)
CONTENT_WORDS = re.compile(r"content|creator|viral|image generator|video|social|reels|tiktok|linkedin", re.I)
ENTERPRISE_WORDS = re.compile(r"enterprise|salesforce|google|microsoft|aws|cloud|security|crowdstrike|palo alto", re.I)


@dataclass
class RawSignal:
    rank: int
    topic: str
    source: str = ""
    priority: float = 0.0
    pillar: str = "Systems Behind Success"
    surface_narrative: str = ""
    hidden_incentive: str = ""
    possible_hook: str = ""
    evidence: str = ""
    risk: str = "low"
    raw: Dict[str, str] = field(default_factory=dict)


@dataclass
class SignalCard:
    id: str
    rank: int
    topic: str
    source: str
    priority: float
    ved_lens_score: float
    final_score: float
    pillar: str
    series: str
    why_now: str
    ved_angle: str
    surface_narrative: str
    hidden_incentive: str
    contrarian_angle: str
    what_is_hard: str
    what_is_fake_or_overvalued: str
    what_is_real_or_undervalued: str
    what_ved_would_copy: str
    what_ved_would_ignore: str
    market_direction: str
    possible_hook: str
    evidence_links: List[str]
    risk_level: str
    platform_fit: List[str]


def slug(text: str, max_len: int = 80) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return value[:max_len].strip("-") or "signal"


def short_id(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()[:14]


def clean(text: str) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    return text


def sentence_topic(topic: str, max_chars: int = 90) -> str:
    topic = clean(topic)
    if len(topic) <= max_chars:
        return topic
    cut = topic[:max_chars].rsplit(" ", 1)[0]
    cut = cut.rstrip(".,;:")
    # Avoid awkward truncations like "as it battles Microsoft and Google in".
    while re.search(r"\b(in|as|to|with|of|the|and|or|for)$", cut, flags=re.I):
        cut = cut.rsplit(" ", 1)[0].rstrip(".,;:")
    return cut


def sentence_cap(text: str) -> str:
    text = clean(text)
    return text[:1].upper() + text[1:] if text else text


def linkedin_hard_phrase(text: str) -> str:
    text = clean(text)
    text = re.sub(r"^Not the announcement\.\s*", "", text, flags=re.I)
    text = text.rstrip(".")
    return text[:1].lower() + text[1:] if text else text


def latest_raw_signals_path() -> Optional[Path]:
    base = REPO / "data" / "signals"
    if not base.exists():
        return None
    candidates = sorted(base.glob("*/raw_signals.md"), reverse=True)
    return candidates[0] if candidates else None


def parse_raw_signals_md(path: Path) -> List[RawSignal]:
    text = path.read_text(encoding="utf-8")
    sections = re.split(r"\n(?=###\s+\d+\.\s+)", text)
    signals: List[RawSignal] = []
    for section in sections:
        heading = re.search(r"###\s+(\d+)\.\s+(.+)", section)
        if not heading:
            continue
        rank = int(heading.group(1))
        topic = clean(heading.group(2))
        fields: Dict[str, str] = {}
        for line in section.splitlines():
            m = re.match(r"-\s+([^:]+):\s*(.*)$", line.strip())
            if m:
                fields[m.group(1).strip().lower()] = clean(m.group(2))
        priority = 0.0
        pm = re.match(r"([0-9.]+)", fields.get("priority", ""))
        if pm:
            priority = float(pm.group(1))
        signals.append(
            RawSignal(
                rank=rank,
                topic=topic,
                source=fields.get("source", ""),
                priority=priority,
                pillar=fields.get("pillar", "Systems Behind Success"),
                surface_narrative=fields.get("surface narrative", ""),
                hidden_incentive=fields.get("hidden incentive", ""),
                possible_hook=fields.get("possible hook", ""),
                evidence=fields.get("evidence", ""),
                risk=fields.get("risk", "low"),
                raw=fields,
            )
        )
    return signals


def infer_pillar(signal: RawSignal) -> str:
    blob = f"{signal.topic} {signal.hidden_incentive} {signal.surface_narrative}".lower()
    if FUNDING_WORDS.search(blob):
        return "The Bullshit Audit"
    if AGENT_WORDS.search(blob):
        return "Future Beliefs"
    if CONTENT_WORDS.search(blob):
        return "Structural Virality"
    if "founder" in blob or "layoff" in blob or "rejection" in blob:
        return "Founder Reality"
    return signal.pillar or "Systems Behind Success"


def ved_lens_score(signal: RawSignal, pillar: str) -> float:
    blob = f"{signal.topic} {signal.hidden_incentive} {signal.surface_narrative} {signal.source}".lower()
    score = signal.priority or 5.0
    if FUNDING_WORDS.search(blob):
        score += 0.7
    if AGENT_WORDS.search(blob):
        score += 0.8
    if CONTENT_WORDS.search(blob):
        score += 0.5
    if ENTERPRISE_WORDS.search(blob):
        score += 0.5
    if "trust" in blob or "credibility" in blob:
        score += 0.6
    if "workflow" in blob:
        score += 0.6
    if RISK_WORDS.search(blob):
        score -= 1.3
    if pillar in {"Future Beliefs", "The Bullshit Audit", "Structural Virality"}:
        score += 0.3
    return round(max(0.0, min(10.0, score)), 2)


def evidence_links(signal: RawSignal) -> List[str]:
    links = []
    for part in re.split(r",\s*", signal.evidence or ""):
        part = part.strip()
        if part and part.lower() != "none":
            links.append(part)
    return links


def make_why_now(signal: RawSignal, pillar: str) -> str:
    topic = sentence_topic(signal.topic, 105)
    if FUNDING_WORDS.search(signal.topic):
        return f"{topic} is being packaged as momentum right now, which makes it a live test of how funding turns into credibility."
    if AGENT_WORDS.search(signal.topic):
        return f"{topic} sits inside the current agent shift: people are moving from demos to tools that touch real workflows."
    if CONTENT_WORDS.search(signal.topic):
        return f"{topic} matters now because content markets are rewarding formats and language faster than deep understanding."
    if "arxiv" in signal.source.lower():
        return f"{topic} is early research, but it hints at where builder behavior and AI workflows may move next."
    return f"{topic} is visible now, but the useful content is the system underneath the headline."


def make_ved_angle(signal: RawSignal, pillar: str) -> str:
    topic = sentence_topic(signal.topic, 105)
    if pillar == "The Bullshit Audit":
        return f"Do not audit whether {topic} is impressive. Audit what made people believe it was inevitable: capital, category timing, distribution, and trust transfer."
    if pillar == "Future Beliefs":
        return f"Use {topic} to explain that AI adoption is becoming a trust and workflow problem, not a raw capability problem."
    if pillar == "Structural Virality":
        return f"Use {topic} to show that people share the identity and language around a trend, not the trend itself."
    if pillar == "Founder Reality":
        return f"Use {topic} to explain what a founder without inherited credibility would misunderstand if they copied the visible layer."
    return f"Use {topic} as an incentive map: product, pain, distribution, credibility, timing."


def make_card(signal: RawSignal) -> SignalCard:
    pillar = infer_pillar(signal)
    score = ved_lens_score(signal, pillar)
    risk_level = "high" if RISK_WORDS.search(signal.topic) else (signal.risk or "low")
    if risk_level not in {"low", "medium", "high"}:
        risk_level = "medium"
    if risk_level == "high":
        score = round(max(0.0, score - 1.0), 2)
    final_score = round((score * 0.7) + ((signal.priority or score) * 0.3), 2)
    topic = sentence_topic(signal.topic, 120)
    hidden = signal.hidden_incentive or "The hidden incentive is the trust, distribution, or credibility layer that made this visible."
    return SignalCard(
        id=short_id(signal.source, signal.topic, str(signal.rank)),
        rank=signal.rank,
        topic=topic,
        source=signal.source,
        priority=signal.priority,
        ved_lens_score=score,
        final_score=final_score,
        pillar=pillar,
        series=PILLAR_SERIES.get(pillar, "Nobody Asked, But Here's What's Actually Happening"),
        why_now=make_why_now(signal, pillar),
        ved_angle=make_ved_angle(signal, pillar),
        surface_narrative=signal.surface_narrative or f"People will treat this as a news update: {topic}.",
        hidden_incentive=hidden,
        contrarian_angle=make_ved_angle(signal, pillar),
        what_is_hard=what_is_hard(signal, pillar),
        what_is_fake_or_overvalued=what_is_overvalued(signal, pillar),
        what_is_real_or_undervalued=what_is_undervalued(signal, pillar),
        what_ved_would_copy=what_copy(signal, pillar),
        what_ved_would_ignore=what_ignore(signal, pillar),
        market_direction=market_direction(signal, pillar),
        possible_hook=signal.possible_hook or default_hook(signal.topic, pillar),
        evidence_links=evidence_links(signal),
        risk_level=risk_level,
        platform_fit=PLATFORM_PRIORITY.get(pillar, ["x", "linkedin", "instagram"]),
    )


def what_is_hard(signal: RawSignal, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return "Not the announcement. The hard part is earning belief before the market has complete proof."
    if pillar == "Future Beliefs":
        return "Getting AI inside a real workflow where mistakes, permissions, and accountability matter."
    if pillar == "Structural Virality":
        return "Compressing the idea into language people want to carry publicly."
    return "Separating the mechanism from the visible outcome."


def what_is_overvalued(signal: RawSignal, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return "The headline number, logo, or launch narrative."
    if pillar == "Future Beliefs":
        return "Raw model capability without workflow trust."
    if pillar == "Structural Virality":
        return "The format itself, without the belief it transfers."
    return "The visible layer everyone can copy."


def what_is_undervalued(signal: RawSignal, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return "The credibility stack: who already trusts them, who transferred trust, and why now."
    if pillar == "Future Beliefs":
        return "Permissions, auditability, human override, and workflow memory."
    if pillar == "Structural Virality":
        return "The phrase that lets the audience explain the world to someone else."
    return "The incentive path that made the outcome visible."


def what_copy(signal: RawSignal, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return "Copy the trust path, not the headline."
    if pillar == "Future Beliefs":
        return "Copy the workflow wedge: where AI removes redundant coordination while humans keep judgment."
    if pillar == "Structural Virality":
        return "Copy the portable phrase and identity signal, not the surface format."
    return "Copy the mechanism, not the aesthetic."


def what_ignore(signal: RawSignal, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return "Ignore the reflex to call everything either genius or fake. The useful answer is layered."
    if pillar == "Future Beliefs":
        return "Ignore demos that cannot survive accountability inside real workflows."
    if pillar == "Structural Virality":
        return "Ignore trend-chasing that does not install a belief."
    return "Ignore surface imitation."


def market_direction(signal: RawSignal, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return "Markets keep rewarding clear stories before deep proof. Builders need to understand credibility as infrastructure."
    if pillar == "Future Beliefs":
        return "AI is moving from isolated tools into accountable operating layers."
    if pillar == "Structural Virality":
        return "Distribution is becoming a language game: the best idea is the one people can repeat."
    return "The market rewards people who can read incentives, not just headlines."


def default_hook(topic: str, pillar: str) -> str:
    short = sentence_topic(topic, 72)
    if pillar == "The Bullshit Audit":
        return f"The interesting part of {short} is not the announcement. It is the credibility layer."
    if pillar == "Future Beliefs":
        return "AI adoption is not a model problem anymore. It is a trust problem."
    if pillar == "Structural Virality":
        return "People do not share trends. They share identity."
    if pillar == "Founder Reality":
        return "Most founders copy what is visible because the real lesson is painful."
    return "The product is not always the product. Sometimes the system is."


def hook_options(card: SignalCard) -> List[str]:
    topic = sentence_topic(card.topic, 75)
    if card.pillar == "The Bullshit Audit":
        return [
            f"Nobody asked, but the interesting part of {topic} is not the headline.",
            f"This is a credibility stack, not just a startup story.",
            f"Everyone is looking at the product. I think the real game is trust transfer.",
            f"The headline is visible. The distribution path is the lesson.",
            f"If you copy the feature from {topic}, you probably miss the whole game.",
        ]
    if card.pillar == "Future Beliefs":
        return [
            "AI adoption is not a model problem anymore. It is a trust problem.",
            f"{topic} is not really about AI. It is about workflow risk.",
            "The future of agents is not autonomy. It is accountable autonomy.",
            "People keep asking what agents can do. The better question is where they are allowed to work.",
            "The bottleneck moved from capability to permission, memory, and judgment.",
        ]
    if card.pillar == "Structural Virality":
        return [
            "People do not share information. They share identity.",
            f"{topic} will spread only if it gives people language.",
            "A phrase is more viral than a paragraph.",
            "Most creators chase formats. The good ones build language people repeat.",
            "Virality is not views. It is transmission.",
        ]
    if card.pillar == "Founder Reality":
        return [
            "Most founders copy the visible layer because the invisible layer hurts to study.",
            f"{topic} has a lesson most early founders will probably miss.",
            "Being smart is not enough if nobody trusts you yet.",
            "The market does not reward effort. It rewards proof people can believe.",
            "No one gave me legitimacy, so I built a lens.",
        ]
    return [
        f"The product is not always the product. {topic} proves it.",
        "If you want to understand this, follow the incentive.",
        "Most people are copying the visible layer again.",
        "The useful question is not what happened. It is what system made it visible.",
        "Copy the system, not the screen.",
    ]


def best_hook_reason(card: SignalCard, hooks: List[str]) -> str:
    return "It starts with tension, names the hidden mechanism, and gives Ved a clean path into the system instead of summarizing the news."


def ig_script(card: SignalCard, hooks: List[str]) -> str:
    hook = hooks[0]
    phrase = PILLAR_MEMORABLE.get(card.pillar, "Stop copying the visible layer.")
    return (
        f"{hook}\n\n"
        f"The surface story is simple: {card.topic}.\n\n"
        f"But I do not think the surface is the useful part. The useful part is the system underneath: "
        f"{card.hidden_incentive}\n\n"
        f"Most people will either hype it or dismiss it. Both are lazy.\n\n"
        f"The better question is: what made people believe this, and what part of that belief can a serious builder actually copy?\n\n"
        f"My answer: {card.what_ved_would_copy}\n\n"
        f"{phrase}"
    )


def x_post(card: SignalCard, hooks: List[str]) -> str:
    phrase = PILLAR_MEMORABLE.get(card.pillar, "Follow the incentive.")
    if card.pillar == "Future Beliefs":
        return (
            "AI adoption is not a model problem anymore.\n\n"
            "It is a trust problem.\n\n"
            "Can the agent touch real workflows?\nCan it be audited?\nCan a human override it?\nCan the buyer trust the failure mode?\n\n"
            f"{phrase}"
        )
    if card.pillar == "The Bullshit Audit":
        return (
            f"The interesting part of {sentence_topic(card.topic, 80)} is not the headline.\n\n"
            "It is the credibility layer around it:\n\n"
            "- who transferred trust\n- why the timing works\n- what story became believable\n- what the market is choosing to ignore\n\n"
            "Copy the trust path, not the feature."
        )
    return f"{hooks[0]}\n\n{card.ved_angle}\n\n{phrase}"


def x_thread(card: SignalCard, hooks: List[str]) -> List[str]:
    return [
        hooks[0],
        f"The surface narrative: {card.surface_narrative}",
        f"The hidden incentive: {card.hidden_incentive}",
        f"What is overvalued: {card.what_is_fake_or_overvalued}",
        f"What is undervalued: {card.what_is_real_or_undervalued}",
        f"What I would copy: {card.what_ved_would_copy}",
        f"The portable line: {PILLAR_MEMORABLE.get(card.pillar, 'Stop copying the visible layer.')}",
    ]


def linkedin_post(card: SignalCard, hooks: List[str]) -> str:
    opener = sentence_cap(hooks[0].replace("Nobody asked, but ", ""))
    hard = linkedin_hard_phrase(card.what_is_hard)
    return (
        f"{opener}\n\n"
        f"The surface narrative is: {card.topic}.\n\n"
        f"But the more useful question is not what happened. It is what system made it visible.\n\n"
        f"In this case, the system is: {card.hidden_incentive}\n\n"
        f"That matters for founders and operators because {hard}.\n\n"
        f"The mistake is copying the visible layer: product screenshots, launch copy, funding language, or the latest AI wrapper.\n\n"
        f"The better move is to study the mechanism:\n"
        f"1. What belief was created?\n"
        f"2. Who transferred credibility?\n"
        f"3. What workflow or pain made it urgent?\n"
        f"4. What part is actually defensible?\n\n"
        f"{card.what_ved_would_copy}\n\n"
        f"{PILLAR_MEMORABLE.get(card.pillar, 'Stop copying the visible layer.')}"
    )


def visual_direction(card: SignalCard) -> Dict[str, str]:
    if card.pillar == "Future Beliefs":
        return {
            "format": "direct_camera",
            "suggested_background": "simple founder desk setup, raw phone, clean audio",
            "caption_placement": "center-lower, away from face and platform UI",
            "cover_text": "AI ADOPTION IS TRUST",
            "image_generation_prompt": "Generate a minimal enterprise-style visual showing fragmented tools converging into one accountable AI operating layer. Pale blue, warm white, sparse, premium, no text, no logos, no people.",
            "notes": "Direct camera first. Use generated image only if turning this into carousel/LinkedIn asset.",
        }
    if card.pillar == "The Bullshit Audit":
        return {
            "format": "direct_camera",
            "suggested_background": "plain background, intense direct camera",
            "caption_placement": "large first-line captions, emphasize 'credibility layer'",
            "cover_text": "THE CREDIBILITY LAYER",
            "image_generation_prompt": "Generate a premium minimal visual of stacked translucent layers labeled only through abstract shapes, representing product, distribution, credibility, and timing. No text, no logos, no people.",
            "notes": "Do not use logos or named founder imagery. Keep critique structural, not personal.",
        }
    if card.pillar == "Structural Virality":
        return {
            "format": "carousel",
            "suggested_background": "clean white/blue Helixar-style cards",
            "caption_placement": "one phrase per slide",
            "cover_text": "A PHRASE IS MORE VIRAL THAN A POST",
            "image_generation_prompt": "Generate a minimal abstract visual of a single phrase rippling through a network of nodes, pale blue and warm white, premium, no text, no logos, no people.",
            "notes": "Carousel can work because this is save/share oriented.",
        }
    return {
        "format": "direct_camera",
        "suggested_background": "simple raw founder setup",
        "caption_placement": "caption key phrases only",
        "cover_text": "FOLLOW THE INCENTIVE",
        "image_generation_prompt": "",
        "notes": "Raw direct camera is enough; idea should carry without editing tricks.",
    }


def risk_check(card: SignalCard) -> Dict[str, Any]:
    flags = []
    constraints = [
        "Draft only; Ved approval required before posting.",
        "Separate public fact from Ved interpretation.",
        "Do not allege fraud, scams, or bad intent without hard proof.",
        "Critique incentives/systems, not individuals.",
    ]
    if card.risk_level != "low":
        flags.append("Elevated topic risk; soften named-entity claims and use 'I think' for interpretation.")
    if FUNDING_WORDS.search(card.topic):
        flags.append("Funding narrative: avoid saying the company is fake; audit credibility stack instead.")
    if not card.evidence_links:
        flags.append("No evidence link found; verify before publishing.")
    return {
        "risk_level": card.risk_level,
        "flags": flags,
        "proof_links": card.evidence_links,
        "publishing_constraints": constraints,
    }


def make_content_brief(card: SignalCard) -> Dict[str, Any]:
    hooks = hook_options(card)
    visual = visual_direction(card)
    ig = ig_script(card, hooks)
    x = x_post(card, hooks)
    thread = x_thread(card, hooks)
    li = linkedin_post(card, hooks)
    caption = f"{PILLAR_MEMORABLE.get(card.pillar, 'Stop copying the visible layer.')}\n\n{card.what_ved_would_copy}"
    return {
        "id": f"brief_{card.id}",
        "topic": card.topic,
        "platform": "multi",
        "pillar": card.pillar,
        "series": card.series,
        "source_signal_ids": [card.id],
        "why_this_topic_matters_now": card.why_now,
        "why_it_fits_ved": card.ved_angle,
        "core_belief": PILLAR_CORE_BELIEF.get(card.pillar, "Follow the incentive before copying the visible layer."),
        "contrarian_observation": card.contrarian_angle,
        "hidden_mechanism": card.hidden_incentive,
        "personal_proof": "Ved is building Helixar from the operator seat, not commenting from the sidelines; the lens comes from trying to build distribution and trust without inherited legitimacy.",
        "practical_takeaway": card.what_ved_would_copy,
        "memorable_phrase": PILLAR_MEMORABLE.get(card.pillar, "Stop copying the visible layer."),
        "hook_options": hooks,
        "best_hook": hooks[0],
        "best_hook_reason": best_hook_reason(card, hooks),
        "script_or_post": ig,
        "visual_direction": visual,
        "caption": caption,
        "cta": "Comment the layer people are missing, or send this to someone copying the visible layer.",
        "expected_metric": "Saves + shares + serious comments, not raw views.",
        "why_this_should_work": {
            "audience_identity_signal": "Sharing says: I can see the system behind the surface.",
            "emotional_tension": "The audience feels the market rewards surface narratives but wants language for the mechanism.",
            "share_reason": "It gives people a sharper frame to send to founders/operators.",
            "save_reason": "It contains a reusable lens: surface narrative → hidden incentive → copy/ignore.",
            "comment_trigger": "Ask what part of the story people think is real vs artificial credibility.",
        },
        "repurpose": {
            "x_version": x,
            "linkedin_version": li,
            "instagram_version": caption,
            "thread_version": "\n\n".join(f"{i+1}/ {tweet}" for i, tweet in enumerate(thread)),
        },
        "risk_check": risk_check(card),
        "approval_queue_fields": {
            "ig_script": ig,
            "x_post": x,
            "x_thread": thread,
            "linkedin_post": li,
            "visual_recommendation": visual,
        },
    }


def make_platform_package(brief: Dict[str, Any]) -> Dict[str, Any]:
    fields = brief["approval_queue_fields"]
    visual = fields["visual_recommendation"]
    return {
        "idea": brief["topic"],
        "instagram": {
            "cover_text": visual.get("cover_text", brief["memorable_phrase"]),
            "script": fields["ig_script"],
            "caption": brief["caption"],
            "hashtags": ["#founder", "#artificialintelligence", "#startups", "#marketing", "#buildinpublic"],
            "pinned_comment": "What is the layer people are missing here?",
            "posting_note": "Direct-camera Reel. Keep captions clean. No logos/screenshots unless verified and necessary.",
        },
        "tiktok": {
            "script": fields["ig_script"],
            "caption": brief["best_hook"],
            "hashtags": ["#startup", "#aitok", "#founder", "#marketing"],
            "comment_prompt": "Should I break down the incentive map next?",
            "posting_note": "Fast first sentence. Raw delivery. No corporate polish.",
        },
        "youtube_shorts": {
            "title": title_case_short(brief["best_hook"]),
            "description": brief["caption"],
            "pinned_comment": "The useful question: what system made this visible?",
            "posting_note": "Use searchable title; keep 30-60 seconds.",
        },
        "x": {
            "one_liner": fields["x_post"],
            "thread": fields["x_thread"],
            "reply_targets": [],
            "posting_note": "Use as idea test. Reply to serious disagreement only.",
        },
        "linkedin": {
            "post": fields["linkedin_post"],
            "opening_line": brief["best_hook"],
            "business_implication": brief["practical_takeaway"],
            "posting_note": "Mature tone. Reduce slang. Keep system critique, not personal attack.",
        },
        "reddit": {
            "subreddit_fit": [],
            "native_post_or_comment": "Not recommended for posting by default. Use only if there is a specific thread asking about this problem; answer with mechanism, no Helixar mention.",
            "risk_note": "Approval required. No promotion. No link drop.",
            "posting_note": "Manual only.",
        },
        "threads_bluesky": {
            "post": brief["best_hook"] + "\n\n" + brief["memorable_phrase"],
            "posting_note": "Light mirror only after core platforms are approved.",
        },
    }


def title_case_short(text: str) -> str:
    text = re.sub(r"[^A-Za-z0-9$ —:;,.?'’\-]+", " ", text).strip()
    text = text[:90].rsplit(" ", 1)[0]
    return text[:1].upper() + text[1:]


def card_to_dict(card: SignalCard) -> Dict[str, Any]:
    return {
        "id": card.id,
        "rank": card.rank,
        "topic": card.topic,
        "source": card.source,
        "priority": card.priority,
        "ved_lens_score": card.ved_lens_score,
        "final_score": card.final_score,
        "pillar": card.pillar,
        "series": card.series,
        "why_now": card.why_now,
        "ved_angle": card.ved_angle,
        "surface_narrative": card.surface_narrative,
        "hidden_incentive": card.hidden_incentive,
        "contrarian_angle": card.contrarian_angle,
        "what_is_hard": card.what_is_hard,
        "what_is_fake_or_overvalued": card.what_is_fake_or_overvalued,
        "what_is_real_or_undervalued": card.what_is_real_or_undervalued,
        "what_ved_would_copy": card.what_ved_would_copy,
        "what_ved_would_ignore": card.what_ved_would_ignore,
        "market_direction": card.market_direction,
        "possible_hook": card.possible_hook,
        "evidence_links": card.evidence_links,
        "risk_level": card.risk_level,
        "platform_fit": card.platform_fit,
    }


def write_json(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def write_daily_brief(path: Path, date: str, cards: List[SignalCard], briefs: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f"# Daily Viral Brief — {date}",
        "",
        APPROVAL_GATE,
        "",
        "## Executive read",
        f"- Parsed signals: {len(cards)} top scored cards shown from latest public scan.",
        "- Job: pick 1-2 ideas, record direct-camera, approve manually.",
        "- North star: structural virality — shares, saves, reposts, quote posts, high-intent comments, DMs / views.",
        "",
        "## Top 10 signal cards",
    ]
    for i, card in enumerate(cards[:10], 1):
        lines.extend([
            f"\n### {i}. {card.topic}",
            f"- Source: {card.source}",
            f"- Score: {card.final_score}/10 | Ved Lens: {card.ved_lens_score}/10 | Risk: {card.risk_level}",
            f"- Pillar / series: {card.pillar} / {card.series}",
            f"- Why now: {card.why_now}",
            f"- Ved angle: {card.ved_angle}",
            f"- Hidden incentive: {card.hidden_incentive}",
            f"- Copy: {card.what_ved_would_copy}",
            f"- Ignore: {card.what_ved_would_ignore}",
            f"- Evidence: {', '.join(card.evidence_links) if card.evidence_links else 'Verify before publishing'}",
        ])
    lines.extend(["", "## Top 5 content briefs"])
    for i, brief in enumerate(briefs, 1):
        lines.extend([
            f"\n### {i}. {brief['topic']}",
            f"- Pillar: {brief['pillar']}",
            f"- Series: {brief['series']}",
            f"- Why now: {brief['why_this_topic_matters_now']}",
            f"- Best hook: {brief['best_hook']}",
            f"- Memorable phrase: {brief['memorable_phrase']}",
            f"- Expected metric: {brief['expected_metric']}",
            f"- Risk: {brief['risk_check']['risk_level']} ({'; '.join(brief['risk_check']['flags']) if brief['risk_check']['flags'] else 'standard approval review'})",
        ])
    lines.extend([
        "",
        "## 30-minute recording plan",
        "1. 0-3 min: Pick one item from approval queue.",
        "2. 3-7 min: Rewrite the first hook in your exact words.",
        "3. 7-18 min: Record 2-3 direct-camera takes.",
        "4. 18-23 min: Pick strongest take; cut dead air only.",
        "5. 23-28 min: Add captions + cover phrase.",
        "6. 28-30 min: Approve / revise / kill the package manually.",
        "",
        "## Metrics to watch",
        "- Shares/sends and saves first.",
        "- Comments that say: 'never thought of it like that' or repeat the phrase.",
        "- Serious founder/operator replies.",
        "- Profile visits and follows per view.",
        "- DMs or inbound mentioning Helixar only as secondary signal.",
    ])
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_queue(path: Path, date: str, briefs: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f"# Approval Queue — {date}",
        "",
        APPROVAL_GATE,
        "",
        "Use this file as the manual decision queue. For each item choose: **approve / revise / kill**.",
    ]
    for i, brief in enumerate(briefs, 1):
        fields = brief["approval_queue_fields"]
        risk = brief["risk_check"]
        lines.extend([
            f"\n---\n\n## {i}. {brief['topic']}",
            "",
            f"**Decision:** approve / revise / kill",
            "",
            "### 1. Topic",
            brief["topic"],
            "",
            "### 2. Why now",
            brief["why_this_topic_matters_now"],
            "",
            "### 3. Ved angle",
            brief["why_it_fits_ved"],
            "",
            "### 4. Hook options",
        ])
        lines.extend([f"{j}. {hook}" for j, hook in enumerate(brief["hook_options"], 1)])
        lines.extend([
            "",
            "### 5. IG script",
            fields["ig_script"],
            "",
            "### 6. X post/thread",
            "**Post:**",
            fields["x_post"],
            "",
            "**Thread:**",
        ])
        lines.extend([f"{j}/ {tweet}" for j, tweet in enumerate(fields["x_thread"], 1)])
        lines.extend([
            "",
            "### 7. LinkedIn post",
            fields["linkedin_post"],
            "",
            "### 8. Visual recommendation",
            f"- Format: {fields['visual_recommendation'].get('format', '')}",
            f"- Cover text: {fields['visual_recommendation'].get('cover_text', '')}",
            f"- Notes: {fields['visual_recommendation'].get('notes', '')}",
        ])
        if fields["visual_recommendation"].get("image_generation_prompt"):
            lines.append(f"- Image prompt: {fields['visual_recommendation']['image_generation_prompt']}")
        lines.extend([
            "",
            "### 9. Risk check",
            f"- Risk level: {risk['risk_level']}",
            f"- Flags: {'; '.join(risk['flags']) if risk['flags'] else 'None'}",
            f"- Proof links: {', '.join(risk['proof_links']) if risk['proof_links'] else 'Verify before publishing'}",
            "- Constraints:",
        ])
        lines.extend([f"  - {c}" for c in risk["publishing_constraints"]])
        lines.extend([
            "",
            "### 10. Approve / revise / kill",
            "- [ ] Approve",
            "- [ ] Revise",
            "- [ ] Kill",
        ])
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def run_scan_if_requested(scan: bool) -> None:
    if not scan:
        return
    cmd = ["python3", "scripts/daily_public_signal_scan.py", "--limit-per-source", "8", "--top", "20"]
    subprocess.run(cmd, cwd=str(REPO), check=True)


def output_date_from_path(path: Path) -> str:
    parent = path.parent.name
    if re.match(r"\d{4}-\d{2}-\d{2}$", parent):
        return parent
    return datetime.now(timezone.utc).date().isoformat()


def orchestrate(input_path: Path, date: Optional[str] = None, min_score: float = 0.0) -> Dict[str, Any]:
    raw = parse_raw_signals_md(input_path)
    if not raw:
        raise SystemExit(f"No signals parsed from {input_path}")
    cards = [make_card(sig) for sig in raw]
    cards = [card for card in cards if card.final_score >= min_score]
    cards.sort(key=lambda c: (c.final_score, c.ved_lens_score, -c.rank), reverse=True)
    top_10 = cards[:10]
    top_5 = cards[:5]
    briefs = [make_content_brief(card) for card in top_5]
    packages = [make_platform_package(brief) for brief in briefs]
    run_date = date or output_date_from_path(input_path)

    content_obj = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "date": run_date,
        "source_file": str(input_path),
        "approval_gate": APPROVAL_GATE,
        "top_signal_cards": [card_to_dict(c) for c in top_10],
        "content_briefs": briefs,
        "platform_packages": packages,
        "approval_queue": [
            {
                "topic": b["topic"],
                "why_now": b["why_this_topic_matters_now"],
                "ved_angle": b["why_it_fits_ved"],
                "hook_options": b["hook_options"],
                "ig_script": b["approval_queue_fields"]["ig_script"],
                "x_post": b["approval_queue_fields"]["x_post"],
                "x_thread": b["approval_queue_fields"]["x_thread"],
                "linkedin_post": b["approval_queue_fields"]["linkedin_post"],
                "visual_recommendation": b["approval_queue_fields"]["visual_recommendation"],
                "risk_check": b["risk_check"],
                "decision": "approve / revise / kill",
            }
            for b in briefs
        ],
    }

    brief_path = REPO / "data" / "briefs" / run_date / "daily_viral_brief.md"
    content_path = REPO / "data" / "content" / run_date / "content_packages.json"
    queue_path = REPO / "data" / "approval_queue" / run_date / "queue.md"

    write_daily_brief(brief_path, run_date, top_10, briefs)
    write_json(content_path, content_obj)
    write_queue(queue_path, run_date, briefs)

    return {
        "date": run_date,
        "signals_parsed": len(raw),
        "signal_cards": len(top_10),
        "content_briefs": len(briefs),
        "outputs": {
            "daily_viral_brief": str(brief_path),
            "content_packages": str(content_path),
            "approval_queue": str(queue_path),
        },
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build Ved Viral OS daily brief/content packages/approval queue from raw_signals.md")
    parser.add_argument("--input", default="", help="Path to raw_signals.md. Defaults to latest data/signals/*/raw_signals.md")
    parser.add_argument("--date", default="", help="Output date folder YYYY-MM-DD. Defaults to input folder date.")
    parser.add_argument("--scan", action="store_true", help="Run scripts/daily_public_signal_scan.py before orchestrating")
    parser.add_argument("--min-score", type=float, default=0.0, help="Minimum final Ved score to keep before selecting top 10")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    run_scan_if_requested(args.scan)
    input_path = Path(args.input) if args.input else latest_raw_signals_path()
    if input_path is None:
        raise SystemExit("No raw_signals.md found. Run scripts/daily_public_signal_scan.py first or pass --input.")
    if not input_path.is_absolute():
        input_path = REPO / input_path
    if not input_path.exists():
        raise SystemExit(f"Input not found: {input_path}")
    result = orchestrate(input_path=input_path, date=args.date or None, min_score=args.min_score)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
