#!/usr/bin/env python3
"""Generate platform-loop packages and a Daily Platform Brief from scored signals.

Outputs:
- data/content/YYYY-MM-DD/platform_packages.json
- data/briefs/YYYY-MM-DD/daily_platform_brief.md
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from orchestrator_runner import REPO, SignalCard, hook_options, visual_direction, risk_check
from persona_config import approval_gate, assert_content_ready, dated_dir, latest_dated_file, load_persona, output_summary_persona
from v4_intelligence import enrich_signal, remember_hooks_from_packages, ensure_published_posts_csv, ensure_target_accounts_csv, ensure_hook_bank

APPROVAL_GATE = "DRAFT ONLY — no auto-posting, no auto-comments, no DMs, no likes, no reposts. Ved must approve manually."


def latest_scored_path() -> Optional[Path]:
    candidates = sorted((REPO / "data" / "signals").glob("*/scored_signals.json"), reverse=True)
    return candidates[0] if candidates else None


def as_card(d: Dict[str, Any]) -> SignalCard:
    return SignalCard(
        id=d.get("id") or d.get("signal_id", ""),
        rank=int(d.get("rank", 0) or 0),
        topic=d.get("topic", ""),
        source=d.get("source", ""),
        priority=float(d.get("priority", 0) or 0),
        ved_lens_score=float(d.get("ved_lens_score", 0) or 0),
        final_score=float(d.get("final_score", 0) or 0),
        pillar=d.get("pillar", "Systems Behind Success"),
        series=d.get("series", ""),
        why_now=d.get("why_now") or d.get("why_people_care", ""),
        ved_angle=d.get("ved_angle") or d.get("why_ved_should_care", ""),
        surface_narrative=d.get("surface_narrative", ""),
        hidden_incentive=d.get("hidden_incentive", ""),
        contrarian_angle=d.get("contrarian_angle", ""),
        what_is_hard=d.get("what_is_hard", ""),
        what_is_fake_or_overvalued=d.get("what_is_fake_or_overvalued", ""),
        what_is_real_or_undervalued=d.get("what_is_real_or_undervalued", ""),
        what_ved_would_copy=d.get("what_ved_would_copy", ""),
        what_ved_would_ignore=d.get("what_ved_would_ignore", ""),
        market_direction=d.get("market_direction", ""),
        possible_hook=d.get("possible_hook", ""),
        evidence_links=d.get("evidence_links", []),
        risk_level=d.get("risk_level", "low"),
        platform_fit=d.get("platform_fit", ["linkedin", "instagram", "x"]),
    )


def pick_signals(obj: Dict[str, Any], limit: int) -> List[Dict[str, Any]]:
    signals = [s for s in obj["scored_signals"] if s.get("recommended_action") == "post"]
    if len(signals) < limit:
        signals = obj["scored_signals"]
    return signals[:limit]


def linkedin_package(card: SignalCard) -> Dict[str, Any]:
    hooks = hook_options(card)
    post = f"""{hooks[0]}

The surface story is: {card.topic}.

But the professional question is not the headline. It is what this reveals about workflow, trust, distribution, or credibility.

{card.hidden_incentive}

For operators, the lesson is simple:
- What work surface does this enter?
- Who already trusts the system?
- What risk does it remove?
- What coordination layer does it compress?

{card.what_ved_would_copy}

The visible layer is the announcement. The useful layer is the mechanism."""
    return {
        "platform": "linkedin",
        "platform_loop_target": "professional graph + expertise + meaningful comments",
        "content_type": "founder_analysis_post",
        "loop_goal": "enterprise trust + professional comments",
        "hook_options": hooks,
        "final_draft": post,
        "visual_direction": "Text post first. Optional document carousel if the mechanism has 4+ steps.",
        "caption": "",
        "cta": "What workflow is still trapped inside coordination work?",
        "expected_metric": "Serious comments from founders/operators, saves, reposts with context, profile visits, inbound.",
    }


def instagram_package(card: SignalCard, platform: str = "instagram") -> Dict[str, Any]:
    hooks = hook_options(card)
    script = f"""{hooks[0]}

People will talk about the headline: {card.topic}.

But the headline is not the useful part.

The useful part is this: {card.hidden_incentive}

Most people copy what they can see.

The product. The launch. The format. The funding line.

Serious builders should copy the invisible thing: {card.what_ved_would_copy}

That's the difference between chasing news and seeing the system."""
    loop = "interest graph + retention + saves/sends"
    if platform == "tiktok":
        loop = "interest graph + fast hook + native trend adaptation"
    if platform == "youtube_shorts":
        loop = "shorts recommendation + viewer satisfaction"
    return {
        "platform": platform,
        "platform_loop_target": loop,
        "content_type": "reel_direct_camera" if platform != "youtube_shorts" else "shorts_direct_camera",
        "loop_goal": "3-second hold + completion + send/save",
        "hook_options": hooks[:10],
        "final_draft": script,
        "visual_direction": "Direct camera. Strong cover text. Captions emphasize the memorable phrase. Adapt title/caption natively per platform.",
        "caption": f"{card.what_ved_would_copy}\n\nStop copying the visible layer.",
        "cta": "Send this to someone copying the visible layer." if platform == "instagram" else "Comment if you want the incentive map.",
        "expected_metric": "3-second hold, completion, replay, sends, saves, profile visits, follows per view.",
    }


def x_package(card: SignalCard) -> Dict[str, Any]:
    hooks = hook_options(card)
    thread = [
        hooks[0],
        f"Surface narrative: {card.surface_narrative}",
        f"Hidden incentive: {card.hidden_incentive}",
        f"What people overvalue: {card.what_is_fake_or_overvalued}",
        f"What people undervalue: {card.what_is_real_or_undervalued}",
        f"What to copy: {card.what_ved_would_copy}",
        "The question is not what happened. The question is what system made it visible.",
    ]
    return {
        "platform": "x",
        "platform_loop_target": "community graph + debate + phrase testing",
        "content_type": "one_liner_plus_thread",
        "loop_goal": "replies, quote posts, founder/operator recognition",
        "hook_options": hooks,
        "final_draft": f"{hooks[0]}\n\n{card.what_ved_would_copy}",
        "thread": thread,
        "visual_direction": "No visual required unless quote-posting a verified public source manually.",
        "caption": "",
        "cta": "Where do you think the real leverage is here?",
        "expected_metric": "Replies from target accounts, reposts, quotes, bookmarks, profile clicks, DMs, phrase adoption.",
    }


def company_package(card: SignalCard) -> Dict[str, Any]:
    draft = f"""The next phase of AI marketing is not just generation.

It is content intelligence, workflow memory, and agentic execution across the marketing system.

Signals like {card.topic} matter because they show the broader shift: tools are moving from isolated outputs into operating layers.

The companies that win will not use the most AI tools. They will redesign the workflow around human judgment and accountable agents."""
    return {
        "platform": "helixar_company_page",
        "platform_loop_target": "category authority + enterprise credibility",
        "content_type": "company_category_pov",
        "loop_goal": "calm institutional credibility",
        "hook_options": ["The next phase of AI marketing is not just generation.", "Marketing is becoming an operating system."],
        "final_draft": draft,
        "visual_direction": "Calm company POV. Minimal Helixar-style text graphic or no visual.",
        "caption": "",
        "cta": "Follow Helixar for AI marketing OS thinking.",
        "expected_metric": "Company page follower growth, saves, operator comments, enterprise credibility signals.",
    }


def package_signal(d: Dict[str, Any]) -> Dict[str, Any]:
    card = as_card(d)
    vis = visual_direction(card)
    return {
        "signal_id": card.id,
        "topic": card.topic,
        "pillar": card.pillar,
        "series": card.series,
        "viral_relevance_score": d.get("viral_relevance_score"),
        "trend_verdict": d.get("trend_verdict"),
        "recommended_action": d.get("recommended_action"),
        "why_now": d.get("why_now") or d.get("why_people_care"),
        "where_spreading": d.get("platforms_detected", []),
        "why_ved_should_talk": d.get("why_ved_should_care") or card.ved_angle,
        "hidden_system": card.hidden_incentive,
        "risk_check": risk_check(card),
        "packages": {
            "linkedin": linkedin_package(card),
            "instagram": instagram_package(card, "instagram"),
            "x": x_package(card),
            "tiktok": instagram_package(card, "tiktok"),
            "youtube_shorts": instagram_package(card, "youtube_shorts"),
            "company_page": company_package(card),
        },
        "visual_prompt": vis.get("image_generation_prompt", ""),
    }


def write_brief(path: Path, packages: List[Dict[str, Any]], gate: str = APPROVAL_GATE, persona_name: str = "Ved") -> None:
    lines = [f"# {persona_name} Viral OS — Daily Platform Brief", "", gate, "", "## 1. Highest Conviction Topics"]
    for i, item in enumerate(packages, 1):
        lines += [
            f"\n### Topic {i}: {item['topic']}",
            f"Score: {item['viral_relevance_score']}",
            f"Why now: {item['why_now']}",
            f"Where it is spreading: {', '.join(item['where_spreading'])}",
            f"Why it matters: {item['hidden_system']}",
            f"Why Ved should talk about it: {item['why_ved_should_talk']}",
            f"Hidden system: {item['hidden_system']}",
            f"Risk: {item['risk_check']['risk_level']} | v4 risk: {item.get('content_risk', {}).get('level', 'low')}",
            f"Format router: {item.get('content_type_router', {}).get('recommended_format', 'direct_camera')} — {item.get('content_type_router', {}).get('reason', '')}",
            f"Source quality: authority {item.get('source_quality', {}).get('authority_score', 'n/a')}, PR risk {item.get('source_quality', {}).get('press_release_risk', 'n/a')}",
            f"Entity familiarity: {item.get('known_entity', {}).get('entity_familiarity_score', 'n/a')} / {item.get('known_entity', {}).get('audience_awareness', 'n/a')}",
            f"Core phrase: {item.get('ved_phrase_check', {}).get('inserted_phrase') or item.get('ved_phrase_check', {}).get('suggested_phrase', '')}",
            f"Recommendation: {item['recommended_action']}",
        ]
    lines += ["", "## 2. LinkedIn Plan"]
    if packages:
        li = packages[0]["packages"]["linkedin"]
        company = packages[0]["packages"]["company_page"]
        lines += [
            f"Personal post: {li['hook_options'][0]}",
            f"Company page post: {company['hook_options'][0]}",
            "10 engagement targets: run `python3 scripts/generate_engagement_targets.py`.",
            "Comment angles: permission/auditability, workflow trust, credibility stack, distribution path.",
            f"Expected metric: {li['expected_metric']}",
        ]
    lines += ["", "## 3. Instagram Plan"]
    if packages:
        ig = packages[0]["packages"]["instagram"]
        lines += ["Reel batch: top 3 topics from platform packages.", "Hook variants:"]
        lines += [f"- {h}" for h in ig["hook_options"][:5]]
        lines += [f"Caption strategy: {ig['caption']}", f"Visual strategy: {ig['visual_direction']}", f"Expected metric: {ig['expected_metric']}"]
    lines += ["", "## 4. X Plan"]
    if packages:
        x = packages[0]["packages"]["x"]
        lines += ["5 one-liners:"]
        lines += [f"- {p['packages']['x']['final_draft']}" for p in packages[:5]]
        lines += ["1 thread: use the top package thread.", "15 reply targets: run `python3 scripts/generate_engagement_targets.py`.", "DM opportunities: manual only after repeated serious interaction.", f"Expected metric: {x['expected_metric']}"]
    lines += [
        "", "## 5. Repurposing",
        "- Instagram → TikTok / YouTube Shorts: same core video, adapt title/caption/overlay.",
        "- X → Threads: only strongest phrases, no thread spam.",
        "- LinkedIn → company page / newsletter: convert Ved edge into calmer category POV.",
        "", "## 6. Approval Queue", "Approve:", "- Pick 1-2 topics from `data/approval_queue/YYYY-MM-DD/queue.md`.",
        "Revise:", "- Tighten hook or proof if angle is strong but unclear.",
        "Kill:", "- Any topic with weak Ved lens, weak loop trigger, or unverified risky claim.",
    ]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def build(scored_path: Path, top: int = 5, persona_id: str = "") -> Dict[str, Any]:
    obj = json.loads(scored_path.read_text())
    obj_persona = obj.get("persona_id", "")
    effective_persona_id = persona_id or ("" if obj_persona == "legacy_ved" else obj_persona)
    persona = load_persona(effective_persona_id or "ved")
    if effective_persona_id:
        assert_content_ready(persona)
    gate = approval_gate(persona) if effective_persona_id else APPROVAL_GATE
    run_date = obj["date"]
    packages = [enrich_signal(package_signal(s), effective_persona_id) for s in pick_signals(obj, top)]
    # v4 local memory scaffolding: hook bank, publishing tracker, target DB.
    ensure_hook_bank(effective_persona_id)
    ensure_published_posts_csv(effective_persona_id)
    ensure_target_accounts_csv(effective_persona_id)
    hook_bank_path = remember_hooks_from_packages(packages, effective_persona_id)
    out_obj = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "date": run_date,
        "source_file": str(scored_path),
        "persona_id": persona.id if effective_persona_id else "legacy_ved",
        "persona_display_name": persona.display_name,
        "approval_gate": gate,
        "v4_local_memory": {
            "hook_bank": str(hook_bank_path),
            "published_posts_tracker": str(ensure_published_posts_csv(effective_persona_id)),
            "target_accounts": str(ensure_target_accounts_csv(effective_persona_id)),
        },
        "platform_packages": packages,
    }
    content_path = dated_dir("content", run_date, effective_persona_id) / "platform_packages.json"
    brief_path = dated_dir("briefs", run_date, effective_persona_id) / "daily_platform_brief.md"
    content_path.parent.mkdir(parents=True, exist_ok=True)
    content_path.write_text(json.dumps(out_obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_brief(brief_path, packages, gate, persona.display_name)
    result = {"date": run_date, "packages": len(packages), "outputs": {"platform_packages": str(content_path), "daily_platform_brief": str(brief_path)}}
    result.update(output_summary_persona(effective_persona_id))
    return result


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="", help="scored_signals.json path")
    parser.add_argument("--top", type=int, default=5)
    parser.add_argument("--persona", default="", help="Optional isolated persona id: ved, anish, jay")
    args = parser.parse_args()
    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)
    inp = Path(args.input) if args.input else (latest_dated_file("signals", "scored_signals.json", args.persona) if args.persona else latest_scored_path())
    if inp is None:
        raise SystemExit("No scored_signals.json found; run score_trend_diffusion.py first")
    if not inp.is_absolute():
        inp = REPO / inp
    print(json.dumps(build(inp, args.top, args.persona), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
