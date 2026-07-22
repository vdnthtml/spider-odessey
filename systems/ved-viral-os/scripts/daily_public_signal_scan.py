#!/usr/bin/env python3
"""Daily public signal scanner for Ved Viral OS.

Collects permitted public metadata from RSS/JSON/HTML endpoints and writes raw
signal cards. It does not log in, scrape private data, post, comment, DM, like,
repost, or automate engagement.

Default output:
  data/signals/YYYY-MM-DD/raw_signals.json
  data/signals/YYYY-MM-DD/raw_signals.md
"""
from __future__ import annotations

import argparse
import email.utils
import hashlib
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

from persona_config import assert_content_ready, dated_dir, load_persona, output_summary_persona

USER_AGENT = "VedViralOS/1.0 (+public metadata scan; approval-gated)"
REPO = Path(__file__).resolve().parents[1]

RSS_FEEDS = {
    "TechCrunch AI": "https://techcrunch.com/category/artificial-intelligence/feed/",
    "The Verge AI": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    "VentureBeat AI": "https://venturebeat.com/category/ai/feed/",
    "MIT Tech Review AI": "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
    "Axios AI": "https://www.axios.com/technology/artificial-intelligence/rss.xml",
    "CNBC Technology": "https://www.cnbc.com/id/19854910/device/rss/rss.html",
    "arXiv AI cs.AI": "https://export.arxiv.org/rss/cs.AI",
    "arXiv ML cs.LG": "https://export.arxiv.org/rss/cs.LG",
    "Product Hunt Daily": "https://www.producthunt.com/feed",
}

JSON_ENDPOINTS = {
    "Hacker News Front Page": "https://hacker-news.firebaseio.com/v0/topstories.json",
}

GITHUB_TRENDING_URL = "https://github.com/trending?since=daily"
HF_TRENDING_URL = "https://huggingface.co/models?sort=trending"

KEYWORD_WEIGHTS = {
    "agent": 2.5,
    "agents": 2.5,
    "marketing": 2.3,
    "content": 2.0,
    "creator": 1.7,
    "startup": 1.6,
    "funding": 1.6,
    "enterprise": 1.5,
    "workflow": 2.0,
    "automation": 2.0,
    "openai": 1.3,
    "anthropic": 1.2,
    "google": 1.0,
    "meta": 1.0,
    "ai": 1.2,
    "model": 1.0,
    "launch": 1.0,
    "layoff": 1.4,
    "acquisition": 1.5,
    "trust": 2.0,
    "platform": 1.7,
    "linkedin": 1.5,
    "x": 1.0,
}

PILLAR_RULES = [
    ("funding|raise|valuation|accelerator|yc|venture", "The Bullshit Audit"),
    ("agent|workflow|automation|enterprise|compliance|governance", "Future Beliefs"),
    ("creator|content|viral|linkedin|tiktok|instagram|x ", "Structural Virality"),
    ("layoff|failure|pivot|rejection|founder", "Founder Reality"),
    ("github|open source|model|benchmark|paper", "Systems Behind Success"),
]


def fetch_url(url: str, timeout: int = 18) -> Optional[str]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = resp.read(2_000_000)
            charset = resp.headers.get_content_charset() or "utf-8"
            return data.decode(charset, errors="replace")
    except Exception as exc:
        print(f"WARN fetch failed {url}: {exc}", file=sys.stderr)
        return None


def parse_date(value: str) -> Optional[str]:
    if not value:
        return None
    try:
        dt = email.utils.parsedate_to_datetime(value)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        return None


def clean_text(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:1200]


def iter_rss_items(source: str, url: str, limit: int) -> Iterable[Dict[str, Any]]:
    body = fetch_url(url)
    if not body:
        return []
    try:
        root = ET.fromstring(body)
    except ET.ParseError as exc:
        print(f"WARN rss parse failed {source}: {exc}", file=sys.stderr)
        return []

    ns = {"atom": "http://www.w3.org/2005/Atom"}
    items = root.findall(".//item")
    if not items:
        items = root.findall(".//atom:entry", ns)
    out = []
    for item in items[:limit]:
        title = clean_text(item.findtext("title") or item.findtext("atom:title", default="", namespaces=ns))
        link = item.findtext("link") or ""
        if not link:
            link_el = item.find("atom:link", ns)
            link = link_el.attrib.get("href", "") if link_el is not None else ""
        desc = clean_text(item.findtext("description") or item.findtext("summary") or item.findtext("atom:summary", default="", namespaces=ns))
        pub = parse_date(item.findtext("pubDate") or item.findtext("published") or item.findtext("atom:published", default="", namespaces=ns) or "")
        out.append({"source": source, "title": title, "url": link, "summary": desc, "published_at": pub})
    return out


def iter_hn_items(limit: int) -> Iterable[Dict[str, Any]]:
    ids_raw = fetch_url(JSON_ENDPOINTS["Hacker News Front Page"])
    if not ids_raw:
        return []
    try:
        ids = json.loads(ids_raw)[:limit]
    except Exception:
        return []
    out = []
    for story_id in ids:
        body = fetch_url(f"https://hacker-news.firebaseio.com/v0/item/{story_id}.json", timeout=10)
        if not body:
            continue
        try:
            item = json.loads(body)
        except Exception:
            continue
        url = item.get("url") or f"https://news.ycombinator.com/item?id={story_id}"
        out.append({
            "source": "Hacker News Front Page",
            "title": clean_text(item.get("title", "")),
            "url": url,
            "summary": f"HN score {item.get('score', 0)}, comments {item.get('descendants', 0)}",
            "published_at": datetime.fromtimestamp(item.get("time", time.time()), timezone.utc).isoformat(),
            "visible_performance": {"hn_score": item.get("score", 0), "comments": item.get("descendants", 0)},
        })
    return out


def iter_github_trending(limit: int) -> Iterable[Dict[str, Any]]:
    body = fetch_url(GITHUB_TRENDING_URL)
    if not body:
        return []
    repos = []
    # Stable enough for GitHub trending HTML: /owner/repo links with repo names.
    for match in re.finditer(r'href="/([^/\s]+/[^/\s#?]+)"', body):
        repo = match.group(1).strip()
        if repo in {r.get("repo") for r in repos}:
            continue
        if repo.count("/") == 1 and not repo.endswith(("stargazers", "network/members")):
            repos.append({"repo": repo})
        if len(repos) >= limit:
            break
    out = []
    for r in repos:
        repo = r["repo"]
        out.append({
            "source": "GitHub Trending",
            "title": repo,
            "url": f"https://github.com/{repo}",
            "summary": "Repository appeared on GitHub daily trending. Inspect stars/language/readme before using as proof.",
            "published_at": datetime.now(timezone.utc).isoformat(),
        })
    return out


def iter_hf_trending(limit: int) -> Iterable[Dict[str, Any]]:
    body = fetch_url(HF_TRENDING_URL)
    if not body:
        return []
    models = []
    for match in re.finditer(r'href="/([^"<>]+)"', body):
        path = match.group(1).strip("/")
        if path.count("/") == 1 and not any(path.startswith(x) for x in ["datasets/", "spaces/", "docs/"]):
            if path not in models:
                models.append(path)
        if len(models) >= limit:
            break
    return [{
        "source": "Hugging Face Trending Models",
        "title": model,
        "url": f"https://huggingface.co/{model}",
        "summary": "Model appeared in Hugging Face trending model listing. Verify details before claims.",
        "published_at": datetime.now(timezone.utc).isoformat(),
    } for model in models]


def choose_pillar(text: str) -> str:
    lower = text.lower()
    for pattern, pillar in PILLAR_RULES:
        if re.search(pattern, lower):
            return pillar
    return "Systems Behind Success"


def score_signal(title: str, summary: str, source: str) -> Dict[str, float]:
    blob = f"{title} {summary} {source}".lower()
    keyword_score = sum(weight for kw, weight in KEYWORD_WEIGHTS.items() if re.search(rf"\b{re.escape(kw)}\b", blob))
    base = min(10.0, 3.5 + keyword_score)
    risk = 3.0
    if re.search(r"fraud|scam|lawsuit|accused|controversy", blob):
        risk = 7.0
    return {
        "ved_lens_fit": min(10, base),
        "audience_pain": min(10, base - 0.5 if base > 4 else base),
        "contrarian_potential": min(10, base + (1 if re.search(r"funding|raise|hype|viral|layoff", blob) else 0)),
        "timeliness": 8.0,
        "platform_fit": min(10, base),
        "shareability": min(10, base + (1 if re.search(r"content|creator|startup|ai", blob) else 0)),
        "founder_credibility_fit": min(10, base),
        "helixar_bridge": min(10, base + (1 if re.search(r"marketing|agent|workflow|enterprise|content", blob) else -1)),
        "evidence_strength": 7.0 if source not in ["GitHub Trending", "Hugging Face Trending Models"] else 5.5,
        "risk_level": risk,
    }


def infer_card(raw: Dict[str, Any]) -> Dict[str, Any]:
    title = raw.get("title", "")
    summary = raw.get("summary", "")
    source = raw.get("source", "")
    url = raw.get("url", "")
    blob = f"{title}. {summary}"
    pillar = choose_pillar(blob)
    scores = score_signal(title, summary, source)
    final_priority = round((sum(v for k, v in scores.items() if k != "risk_level") / 9) - max(0, scores["risk_level"] - 5) * 0.25, 2)
    source_type = "world_signal"
    if source in ["Hacker News Front Page", "GitHub Trending", "Hugging Face Trending Models", "Product Hunt Daily"]:
        source_type = "platform_trend"

    surface = f"People will treat this as a {source} update: {title}."
    hidden = "Look for the incentive stack: who gets distribution, trust, funding, workflow adoption, or narrative control from this becoming visible."
    if re.search(r"funding|raise|valuation", blob, re.I):
        hidden = "Funding news often manufactures credibility before the market has independently verified depth."
    elif re.search(r"agent|workflow|automation", blob, re.I):
        hidden = "Agent adoption is less about raw capability and more about trust, permissions, auditability, and workflow risk transfer."
    elif re.search(r"content|creator|viral", blob, re.I):
        hidden = "Content trends reveal what identity, language, or emotional tension people are willing to carry."

    return {
        "id": hashlib.sha256(f"{source}|{url}|{title}".encode()).hexdigest()[:16],
        "signal": title,
        "source": source,
        "source_type": source_type,
        "url": url,
        "captured_at": datetime.now(timezone.utc).isoformat(),
        "what_happened": summary or title,
        "why_people_care": "It indicates a live shift in AI, startups, platforms, workflows, or distribution that can be decoded through Ved's lens.",
        "surface_narrative": surface,
        "hidden_incentive": hidden,
        "contrarian_angle": "The interesting part may not be the announcement. It may be the trust path, distribution path, incentive, or timing shift underneath.",
        "ved_relevance": "Fits Ved if it can expose artificial credibility, workflow change, founder reality, structural virality, or AI marketing operating systems.",
        "content_pillar": pillar,
        "possible_hook": make_hook(title, pillar),
        "evidence_links": [url] if url else [],
        "risk_level": "high" if scores["risk_level"] >= 7 else "medium" if scores["risk_level"] >= 5 else "low",
        "scores": scores,
        "final_priority": max(0, min(10, final_priority)),
        "angle_variants": {
            "bullshit_audit": "What is being over-credited here: product, founder, funding, model, or narrative?",
            "founder_reality": "What would a founder without inherited credibility misunderstand if they copied the visible layer?",
            "systems_behind_success": "Map the product, pain, distribution, credibility, and timing layers.",
            "future_belief": "What workflow or trust bottleneck is moving because of this?",
            "structural_virality": "What phrase from this could people repeat to explain the market?",
        },
    }


def make_hook(title: str, pillar: str) -> str:
    if pillar == "The Bullshit Audit":
        return f"The interesting part of {title[:70]} is not the headline. It is the credibility layer."
    if pillar == "Future Beliefs":
        return "AI adoption is not a model problem anymore. It is a trust and workflow problem."
    if pillar == "Structural Virality":
        return "People don't share the trend. They share the identity the trend gives them."
    if pillar == "Founder Reality":
        return "Most founders copy the visible layer because the real pain is harder to admit."
    return "The product is not always the product. Sometimes the system around it is."


def collect(limit_per_source: int) -> List[Dict[str, Any]]:
    raw_items: List[Dict[str, Any]] = []
    for source, url in RSS_FEEDS.items():
        raw_items.extend(iter_rss_items(source, url, limit_per_source))
    raw_items.extend(iter_hn_items(limit_per_source))
    raw_items.extend(iter_github_trending(limit_per_source))
    raw_items.extend(iter_hf_trending(limit_per_source))

    seen = set()
    cards = []
    for item in raw_items:
        key = item.get("url") or item.get("title")
        if not key or key in seen:
            continue
        seen.add(key)
        cards.append(infer_card(item))
    cards.sort(key=lambda c: c["final_priority"], reverse=True)
    return cards


def write_outputs(cards: List[Dict[str, Any]], out_dir: Path, top_n: int) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "raw_signals.json").write_text(json.dumps(cards, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    lines = [f"# Public Signal Scan — {out_dir.name}", "", f"Captured signals: {len(cards)}", "", "## Top signals"]
    for i, c in enumerate(cards[:top_n], 1):
        lines.extend([
            f"\n### {i}. {c['signal']}",
            f"- Source: {c['source']}",
            f"- Priority: {c['final_priority']}/10",
            f"- Pillar: {c['content_pillar']}",
            f"- Surface narrative: {c['surface_narrative']}",
            f"- Hidden incentive: {c['hidden_incentive']}",
            f"- Possible hook: {c['possible_hook']}",
            f"- Evidence: {', '.join(c['evidence_links']) if c['evidence_links'] else 'none'}",
            f"- Risk: {c['risk_level']}",
        ])
    (out_dir / "raw_signals.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit-per-source", type=int, default=8)
    parser.add_argument("--top", type=int, default=20)
    parser.add_argument("--out-dir", default="")
    parser.add_argument("--persona", default="", help="Optional isolated persona id: ved, anish, jay")
    args = parser.parse_args()

    if args.persona:
        persona = load_persona(args.persona)
        assert_content_ready(persona)

    today = datetime.now(timezone.utc).date().isoformat()
    out_dir = Path(args.out_dir) if args.out_dir else dated_dir("signals", today, args.persona)
    cards = collect(args.limit_per_source)
    write_outputs(cards, out_dir, args.top)
    summary = {"signals": len(cards), "out_dir": str(out_dir), "top": min(args.top, len(cards))}
    summary.update(output_summary_persona(args.persona))
    print(json.dumps(summary, indent=2))
    return 0 if cards else 2


if __name__ == "__main__":
    raise SystemExit(main())
