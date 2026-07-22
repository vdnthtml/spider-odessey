#!/usr/bin/env python3
"""Score raw_signals.md with platform-loop Viral Relevance Scoring.

Output: data/signals/YYYY-MM-DD/scored_signals.json
No posting, no engagement automation, no private scraping.
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from orchestrator_runner import REPO, latest_raw_signals_path, parse_raw_signals_md, make_card, card_to_dict, output_date_from_path
from persona_config import assert_content_ready, dated_dir, latest_dated_file, load_persona, output_summary_persona
from v4_intelligence import enrich_signal

KNOWN_ENTITIES = re.compile(r"openai|anthropic|claude|cursor|perplexity|yc|meta|google|microsoft|salesforce|aws|linkedin|slack|notion|github|hugging face|railway|techcrunch|y combinator", re.I)
VED_NICHE = re.compile(r"ai|agent|marketing|startup|founder|creator|content|distribution|credibility|automation|workflow|funding|enterprise|sales|growth", re.I)
SOURCE_MAP = {
    "hacker news": "HN", "product hunt": "Product Hunt", "github": "GitHub", "arxiv": "arXiv",
    "techcrunch": "TechCrunch", "venturebeat": "VentureBeat", "the verge": "The Verge", "mit tech": "MIT Tech Review",
    "cnbc": "CNBC", "linkedin": "LinkedIn", "x": "X", "instagram": "Instagram", "tiktok": "TikTok",
}


def latest_scored_path() -> Optional[Path]:
    candidates = sorted((REPO / "data" / "signals").glob("*/scored_signals.json"), reverse=True)
    return candidates[0] if candidates else None


def uniq(items: List[str]) -> List[str]:
    out: List[str] = []
    for item in items:
        if item and item not in out:
            out.append(item)
    return out


def platforms_detected(source: str, topic: str) -> List[str]:
    blob = f"{source} {topic}".lower()
    found = [label for needle, label in SOURCE_MAP.items() if needle in blob]
    if any(w in blob for w in ["funding", "raises", "raised", "secures $"]):
        found += ["X", "LinkedIn"]
    if "agent" in blob or "ai" in blob:
        found += ["X", "LinkedIn", "Tech News"]
    return uniq(found or ["Tech News"])


def clamp(x: float) -> float:
    return round(max(0.0, min(100.0, x)), 2)


def score_components(card: Any) -> Dict[str, float]:
    blob = f"{card.topic} {card.source} {card.hidden_incentive} {card.ved_angle}"
    low = blob.lower()
    platforms = platforms_detected(card.source, card.topic)
    heat = clamp(25 + 13 * len(platforms) + (10 if any(p in platforms for p in ["X", "LinkedIn"]) else 0))
    familiarity = clamp(40 + (35 if KNOWN_ENTITIES.search(blob) else 0) + (10 if any(w in low for w in ["raises", "secures", "launches", "rolls out"]) else 0))
    ved_fit = clamp(card.ved_lens_score * 10)
    angle_delta = clamp(55 + (20 if ("trust" in low or "credibility" in low) else 0) + (10 if "workflow" in low else 0))
    debate = clamp(45 + (20 if any(w in low for w in ["not", "fail", "versus", "challenge", "battles"]) else 0) + (10 if card.pillar in ["The Bullshit Audit", "Future Beliefs"] else 0))
    business = clamp(45 + (25 if any(w in low for w in ["marketing", "agent", "workflow", "enterprise", "salesforce"]) else 0) + (10 if card.pillar == "Future Beliefs" else 0))
    timing = clamp(60 + (20 if any(w in low for w in ["launches", "raises", "secures", "rolls out"]) else 0))
    fluff = clamp(35 - (15 if VED_NICHE.search(blob) else 0) + (25 if not KNOWN_ENTITIES.search(blob) and "arxiv" not in low else 0))
    vrs = clamp((0.20 * heat) + (0.20 * familiarity) + (0.20 * ved_fit) + (0.15 * angle_delta) + (0.10 * debate) + (0.10 * business) + (0.05 * timing) - (0.20 * fluff))
    return {
        "cross_platform_heat": heat,
        "audience_familiarity": familiarity,
        "ved_lens_fit": ved_fit,
        "novel_angle_delta": angle_delta,
        "debate_potential": debate,
        "business_relevance": business,
        "timing_urgency": timing,
        "fluff_risk": fluff,
        "viral_relevance_score": vrs,
    }


def verdict(vrs: float) -> str:
    if vrs >= 80:
        return "create_today"
    if vrs >= 65:
        return "create_if_angle_strong"
    if vrs >= 50:
        return "monitor"
    return "ignore"


def recommended_action(v: str) -> str:
    return "post" if v in {"create_today", "create_if_angle_strong"} else ("monitor" if v == "monitor" else "ignore")


def build(input_path: Path, date: Optional[str] = None, persona_id: str = "") -> Dict[str, Any]:
    persona = load_persona(persona_id or "ved")
    if persona_id:
        assert_content_ready(persona)
    raw = parse_raw_signals_md(input_path)
    cards = [make_card(sig) for sig in raw]
    run_date = date or output_date_from_path(input_path)
    scored: List[Dict[str, Any]] = []
    for card in cards:
        scores = score_components(card)
        v = verdict(scores["viral_relevance_score"])
        cd = card_to_dict(card)
        cd.update({
            "signal_id": card.id,
            "source_type": "tech_news" if card.source else "manual_note",
            "source_url": card.evidence_links[0] if card.evidence_links else "",
            "entities": uniq(re.findall(KNOWN_ENTITIES, f"{card.topic} {card.source}")),
            "summary": card.surface_narrative,
            "why_people_care": card.why_now,
            "why_ved_should_care": card.ved_angle,
            "platforms_detected": platforms_detected(card.source, card.topic),
            "evidence_count": len(card.evidence_links),
            "social_heat": scores["cross_platform_heat"],
            "business_relevance": scores["business_relevance"],
            "content_potential": max(scores["novel_angle_delta"], scores["debate_potential"]),
            "diffusion_scores": scores,
            "viral_relevance_score": scores["viral_relevance_score"],
            "trend_verdict": v,
            "recommended_action": recommended_action(v),
        })
        scored.append(enrich_signal(cd, persona_id))
    scored.sort(key=lambda x: x["viral_relevance_score"], reverse=True)
    obj = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "date": run_date,
        "source_file": str(input_path),
        "persona_id": persona.id if persona_id else "legacy_ved",
        "persona_display_name": persona.display_name,
        "formula": "VRS=(.20 heat)+(.20 familiarity)+(.20 persona fit)+(.15 angle delta)+(.10 debate)+(.10 business)+(.05 timing)-(.20 fluff)",
        "decision_rule": {"80-100": "create_today", "65-79": "create_if_angle_strong", "50-64": "monitor", "below_50": "ignore"},
        "scored_signals": scored,
    }
    out = dated_dir("signals", run_date, persona_id) / "scored_signals.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    result = {"date": run_date, "input": str(input_path), "signals": len(scored), "output": str(out)}
    result.update(output_summary_persona(persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="raw_signals.md path; defaults to latest")
    parser.add_argument("--date", default="")
    parser.add_argument("--persona", default="", help="Optional isolated persona id: ved, anish, jay")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    inp = Path(args.input) if args.input else (latest_dated_file("signals", "raw_signals.md", args.persona) if args.persona else latest_raw_signals_path())
    if inp is None:
        raise SystemExit("No raw_signals.md found")
    if not inp.is_absolute():
        inp = REPO / inp
    print(json.dumps(build(inp, args.date or None, args.persona), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
