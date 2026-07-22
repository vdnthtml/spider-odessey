#!/usr/bin/env python3
"""Ved Viral OS v4 local intelligence helpers.

Adds memory and routing layers without APIs, auto-posting, or auto-engagement.
Everything is deterministic/local and approval-gated.
"""
from __future__ import annotations

import csv
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

from persona_config import dated_dir, latest_dated_file, load_persona, normalize_persona_id, persona_data_root

REPO = Path(__file__).resolve().parents[1]

CORE_PHRASES = [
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

SOURCE_AUTHORITY = {
    "techcrunch": 82,
    "the verge": 78,
    "venturebeat": 76,
    "mit tech": 88,
    "axios": 80,
    "cnbc": 84,
    "arxiv": 74,
    "product hunt": 64,
    "hacker news": 70,
    "github": 68,
    "hugging face": 68,
    "linkedin": 58,
    "x": 55,
    "instagram": 50,
    "tiktok": 50,
}

KNOWN_ENTITIES = {
    "openai": "platform",
    "anthropic": "known_company",
    "claude": "platform",
    "google": "platform",
    "microsoft": "platform",
    "meta": "platform",
    "salesforce": "known_company",
    "slack": "platform",
    "aws": "platform",
    "github": "platform",
    "linkedin": "platform",
    "perplexity": "known_company",
    "cursor": "known_company",
    "notion": "known_company",
    "y combinator": "category",
    "yc": "category",
    "hugging face": "platform",
    "railway": "known_company",
}

PILLAR_PHRASE = {
    "The Bullshit Audit": "Artificial credibility",
    "Future Beliefs": "The bottleneck moved from labor to judgment",
    "Structural Virality": "Structural virality is not views. It is transmission",
    "Founder Reality": "No one gave me legitimacy, so I built a lens",
    "Systems Behind Success": "Follow the incentive",
    "Independent Thinking": "Stop copying the visible layer",
}

PUBLISHED_COLUMNS = ["date", "platform", "account", "content_package_id", "topic", "pillar", "hook", "url", "posted_at", "notes"]
TARGET_COLUMNS = ["platform", "handle", "name", "category", "why_relevant", "relationship_stage", "last_engaged", "notes"]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def text_blob(item: Dict[str, Any]) -> str:
    parts: List[str] = []
    for key in ["topic", "source", "source_url", "summary", "why_now", "hidden_incentive", "pillar", "surface_narrative", "contrarian_angle"]:
        value = item.get(key)
        if isinstance(value, str):
            parts.append(value)
    return "\n".join(parts)


def score_source_quality(item: Dict[str, Any]) -> Dict[str, int]:
    blob = text_blob(item).lower()
    source = str(item.get("source", "")).lower()
    authority = 50
    for needle, score in SOURCE_AUTHORITY.items():
        if needle in source or needle in blob:
            authority = max(authority, score)
    freshness = 80 if any(w in blob for w in ["launch", "launches", "rolls out", "raises", "secures", "new", "today"]) else 55
    originality = 45
    if "arxiv" in blob or "github" in blob or "hacker news" in blob:
        originality += 20
    if any(w in blob for w in ["analysis", "research", "benchmark", "open source"]):
        originality += 15
    social_proof = 45
    if any(w in blob for w in ["hacker news", "product hunt", "trending", "github", "x", "linkedin"]):
        social_proof += 25
    press_release_risk = 20
    if any(w in blob for w in ["funding", "raises", "raised", "secures", "valuation", "series a", "series b", "series c"]):
        press_release_risk = 75
    if "press release" in blob or "pr newswire" in blob:
        press_release_risk = 90
    return {
        "authority_score": min(100, authority),
        "freshness_score": min(100, freshness),
        "originality_score": min(100, originality),
        "social_proof_score": min(100, social_proof),
        "press_release_risk": min(100, press_release_risk),
    }


def known_entity_score(item: Dict[str, Any]) -> Dict[str, Any]:
    blob = text_blob(item).lower()
    matches = [name for name in KNOWN_ENTITIES if re.search(rf"\b{re.escape(name)}\b", blob)]
    entity_type = "unknown_startup"
    if matches:
        entity_type = KNOWN_ENTITIES[matches[0]]
    elif any(w in blob for w in ["founder", "ceo", "creator"]):
        entity_type = "founder"
    elif any(w in blob for w in ["agent", "workflow", "ai", "marketing", "content"]):
        entity_type = "trend"
    score = 85 if matches else (58 if entity_type in {"trend", "category"} else 35)
    if any(w in blob for w in ["openai", "google", "microsoft", "meta", "salesforce"]):
        score = 95
    awareness = "high" if score >= 75 else "medium" if score >= 50 else "low"
    return {
        "entity_familiarity_score": score,
        "entity_type": entity_type,
        "audience_awareness": awareness,
        "known_entities": matches,
        "rule": "Unknown entity + weak larger system = ignore; unknown entity + strong system = use as example, not headline; known entity + non-obvious angle = prioritize.",
    }


def platform_fit_score(item: Dict[str, Any]) -> Dict[str, int]:
    blob = text_blob(item).lower()
    pillar = str(item.get("pillar", ""))
    fit = {
        "linkedin": 45,
        "instagram": 45,
        "x": 45,
        "youtube_shorts": 40,
        "tiktok": 38,
        "helixar_company": 35,
    }
    if any(w in blob for w in ["enterprise", "workflow", "salesforce", "microsoft", "google", "aws", "security", "b2b"]):
        fit["linkedin"] += 35
        fit["x"] += 20
        fit["helixar_company"] += 30
    if any(w in blob for w in ["debate", "challenge", "battles", "drama", "versus", "not", "fail"]):
        fit["x"] += 35
    if pillar == "Founder Reality" or any(w in blob for w in ["founder", "rejection", "scar", "failure", "personal"]):
        fit["instagram"] += 30
        fit["linkedin"] += 20
        fit["x"] += 10
    if pillar == "Structural Virality" or any(w in blob for w in ["content", "creator", "viral", "language", "phrase"]):
        fit["instagram"] += 25
        fit["tiktok"] += 20
        fit["youtube_shorts"] += 20
        fit["x"] += 15
    if any(w in blob for w in ["framework", "map", "playbook", "system", "steps"]):
        fit["linkedin"] += 20
        fit["instagram"] += 15
    if any(w in blob for w in ["funding", "raises", "valuation", "credibility"]):
        fit["x"] += 20
        fit["linkedin"] += 20
        fit["helixar_company"] -= 10
    return {k: max(0, min(100, v)) for k, v in fit.items()}


def content_type_router(item: Dict[str, Any], platform_fit: Optional[Dict[str, int]] = None) -> Dict[str, str]:
    blob = text_blob(item).lower()
    fit = platform_fit or platform_fit_score(item)
    if any(w in blob for w in ["personal", "founder", "rejection", "scar", "failure"]):
        return {"recommended_format": "founder_log", "reason": "Personal/founder material needs proximity and lived proof."}
    if any(w in blob for w in ["framework", "map", "steps", "playbook", "system"]):
        return {"recommended_format": "carousel", "reason": "Framework-heavy topic should become saveable structured slides."}
    if any(w in blob for w in ["debate", "drama", "versus", "battles", "challenge"]):
        return {"recommended_format": "x_thread", "reason": "Debate-heavy topic should be phrase-tested and argued in public."}
    if fit.get("helixar_company", 0) >= 70:
        return {"recommended_format": "company_pov", "reason": "Enterprise/category topic can become calmer Helixar authority."}
    if fit.get("linkedin", 0) >= 75:
        return {"recommended_format": "linkedin_post", "reason": "Enterprise/operator topic fits serious professional comments."}
    if any(w in blob for w in ["abstract", "visual", "diagram", "architecture"]):
        return {"recommended_format": "image_asset", "reason": "Abstract idea benefits from a visual asset."}
    return {"recommended_format": "direct_camera", "reason": "Belief-heavy topic needs Ved speaking directly, not news summarization."}


def ved_phrase_check(item: Dict[str, Any]) -> Dict[str, Any]:
    blob = text_blob(item).lower()
    present = [phrase for phrase in CORE_PHRASES if phrase.lower().rstrip(".") in blob]
    pillar = str(item.get("pillar", ""))
    suggested = present[0] if present else PILLAR_PHRASE.get(pillar, "Follow the incentive")
    return {
        "has_core_phrase": bool(present),
        "matched_phrases": present,
        "suggested_phrase": suggested,
        "required": True,
    }


def ensure_phrase(item: Dict[str, Any]) -> Dict[str, Any]:
    check = ved_phrase_check(item)
    if check["has_core_phrase"]:
        check["inserted_phrase"] = ""
        return check
    check["has_core_phrase"] = True
    check["inserted_phrase"] = check["suggested_phrase"]
    return check


def helixar_bridge_check(item: Dict[str, Any], platform_fit: Optional[Dict[str, int]] = None) -> Dict[str, Any]:
    blob = text_blob(item).lower()
    fit = platform_fit or platform_fit_score(item)
    should = fit.get("helixar_company", 0) >= 60 or any(w in blob for w in ["marketing", "workflow", "agent", "enterprise", "content intelligence", "operating system"])
    company_angle = ""
    buyer = ""
    pr_risk = 25
    if should:
        company_angle = "Turn Ved's sharp incentive read into calmer category authority: AI marketing is moving from generation to accountable operating systems."
        buyer = "Relevant to founders, CMOs, GTM operators, and enterprise teams trying to reduce coordination work without outsourcing judgment."
        pr_risk = 45 if any(w in blob for w in ["helixar", "we", "our product"]) else 20
    return {
        "should_adapt": bool(should),
        "company_angle": company_angle,
        "buyer_relevance": buyer,
        "risk_of_sounding_like_pr": pr_risk,
    }


def content_risk_classifier(item: Dict[str, Any]) -> Dict[str, Any]:
    blob = text_blob(item).lower()
    flags: List[str] = []
    level = "low"
    if any(w in blob for w in ["fraud", "scam", "illegal", "lawsuit", "criminal", "accused", "defamation"]):
        level = "high"
        flags.append("legal/defamation-sensitive claim language")
    if any(w in blob for w in ["salesforce", "openai", "anthropic", "google", "microsoft", "meta", "startup", "founder", "company"]):
        if level != "high":
            level = "medium"
        flags.append("named entity/company mention")
    if any(w in blob for w in ["funding", "raises", "valuation"]):
        if level != "high":
            level = "medium"
        flags.append("funding/credibility narrative; avoid calling company fake")
    rules = [
        "Attack incentives, systems, narratives, and assumptions — not random people.",
        "Separate public fact from interpretation.",
        "Do not allege fraud, scams, or bad intent without hard proof.",
        "Do not publish raw bitterness.",
    ]
    return {"level": level, "flags": flags, "rules": rules, "approval_required": True}


def source_action_rule(item: Dict[str, Any], entity: Dict[str, Any], quality: Dict[str, int]) -> str:
    strong_system = any(w in text_blob(item).lower() for w in ["workflow", "trust", "credibility", "distribution", "incentive", "agent", "marketing", "platform"])
    if entity["audience_awareness"] == "low" and not strong_system:
        return "ignore_unknown_entity_weak_system"
    if entity["audience_awareness"] == "low" and strong_system:
        return "use_as_example_not_headline"
    if entity["audience_awareness"] == "high" and quality["press_release_risk"] < 80:
        return "prioritize_if_angle_non_obvious"
    return "monitor_or_package_with_proof"


def enrich_signal(item: Dict[str, Any], persona_id: str = "") -> Dict[str, Any]:
    enriched = dict(item)
    quality = score_source_quality(enriched)
    entity = known_entity_score(enriched)
    fit = platform_fit_score(enriched)
    router = content_type_router(enriched, fit)
    phrase = ensure_phrase(enriched)
    bridge = helixar_bridge_check(enriched, fit)
    risk = content_risk_classifier(enriched)
    enriched.update({
        "source_quality": quality,
        "known_entity": entity,
        "platform_fit": fit,
        "content_type_router": router,
        "ved_phrase_check": phrase,
        "helixar_bridge": bridge,
        "content_risk": risk,
        "source_action_rule": source_action_rule(enriched, entity, quality),
        "v4_version": "4.0.0-local-memory",
    })
    if persona_id:
        persona = load_persona(persona_id)
        enriched["persona_id"] = persona.id
        enriched["persona_display_name"] = persona.display_name
    return enriched


def memory_dir(persona_id: str = "") -> Path:
    pid = normalize_persona_id(persona_id)
    return (persona_data_root(pid) / "memory") if pid else (REPO / "data" / "memory")


def publishing_dir(persona_id: str = "") -> Path:
    pid = normalize_persona_id(persona_id)
    return (persona_data_root(pid) / "publishing") if pid else (REPO / "data" / "publishing")


def target_dir(persona_id: str = "") -> Path:
    pid = normalize_persona_id(persona_id)
    return (persona_data_root(pid) / "targets") if pid else (REPO / "data" / "targets")


def ensure_hook_bank(persona_id: str = "") -> Path:
    path = memory_dir(persona_id) / "hook_bank.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        path.write_text(json.dumps({"generated_at": now_iso(), "hooks": []}, indent=2) + "\n", encoding="utf-8")
    return path


def load_hook_bank(persona_id: str = "") -> Dict[str, Any]:
    path = ensure_hook_bank(persona_id)
    return json.loads(path.read_text(encoding="utf-8"))


def save_hook_bank(obj: Dict[str, Any], persona_id: str = "") -> Path:
    path = ensure_hook_bank(persona_id)
    obj["updated_at"] = now_iso()
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return path


def remember_hooks_from_packages(packages: Iterable[Dict[str, Any]], persona_id: str = "") -> Path:
    bank = load_hook_bank(persona_id)
    hooks = bank.setdefault("hooks", [])
    seen = {h.get("hook") for h in hooks}
    for item in packages:
        pillar = item.get("pillar") or item.get("content_pillar") or ""
        for hook in item.get("packages", {}).get("instagram", {}).get("hook_options", [])[:5]:
            if hook and hook not in seen:
                hooks.append({
                    "hook": hook,
                    "type": classify_hook_type(hook),
                    "pillar": pillar,
                    "platforms_used": [],
                    "performance_notes": [],
                    "status": "untested",
                    "created_at": now_iso(),
                })
                seen.add(hook)
    return save_hook_bank(bank, persona_id)


def classify_hook_type(hook: str) -> str:
    h = hook.lower()
    if "not" in h or "isn't" in h or "is not" in h:
        return "direct contradiction"
    if "why" in h or "question" in h:
        return "question"
    if "nobody asked" in h:
        return "contrarian opener"
    return "thesis"


def ensure_published_posts_csv(persona_id: str = "") -> Path:
    path = publishing_dir(persona_id) / "published_posts.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        with path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=PUBLISHED_COLUMNS)
            writer.writeheader()
    return path


def ensure_target_accounts_csv(persona_id: str = "") -> Path:
    path = target_dir(persona_id) / "target_accounts.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        with path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=TARGET_COLUMNS)
            writer.writeheader()
            # Empty but ready. Manual curation should fill rows before real targeting.
    return path


def load_target_accounts(persona_id: str = "") -> List[Dict[str, str]]:
    path = ensure_target_accounts_csv(persona_id)
    with path.open(newline="", encoding="utf-8") as f:
        return [dict(row) for row in csv.DictReader(f) if any(row.values())]


def append_negative_memory(items: List[Dict[str, Any]], persona_id: str = "") -> Path:
    path = memory_dir(persona_id) / "negative_memory.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    current = {"generated_at": now_iso(), "killed_items": []}
    if path.exists():
        current = json.loads(path.read_text(encoding="utf-8"))
        current.setdefault("killed_items", [])
    existing = {(x.get("killed_topic"), x.get("killed_hook"), x.get("date")) for x in current["killed_items"]}
    for item in items:
        key = (item.get("killed_topic"), item.get("killed_hook"), item.get("date"))
        if key not in existing:
            current["killed_items"].append(item)
            existing.add(key)
    current["updated_at"] = now_iso()
    path.write_text(json.dumps(current, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return path


def structural_virality_score(metrics: Dict[str, Any]) -> float:
    views = float(metrics.get("views") or 0)
    if views <= 0:
        return 0.0
    numerator = sum(float(metrics.get(k) or 0) for k in ["shares", "saves", "reposts", "quote_posts", "high_intent_comments", "dms"])
    return round(numerator / views, 4)


def classify_performance(score: float) -> str:
    if score >= 0.08:
        return "turn_into_series"
    if score >= 0.04:
        return "double_down"
    if score >= 0.015:
        return "repackage"
    if score > 0:
        return "monitor"
    return "kill"


def latest_or_legacy_path(kind: str, filename: str, persona_id: str = "") -> Optional[Path]:
    if persona_id:
        return latest_dated_file(kind, filename, persona_id)
    return latest_dated_file(kind, filename, "")
