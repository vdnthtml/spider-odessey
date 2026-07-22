import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))


class V4IntelligenceTests(unittest.TestCase):
    def test_v4_enriches_signal_with_quality_entity_platform_router_phrase_and_bridge(self):
        from v4_intelligence import enrich_signal

        signal = {
            "topic": "Salesforce rolls out Slackbot AI agent for enterprise workflows",
            "source": "VentureBeat AI",
            "source_url": "https://example.com/salesforce-slackbot",
            "summary": "Salesforce launches a workplace AI agent inside Slack.",
            "hidden_incentive": "Agent adoption is less about raw capability and more about trust, permissions, auditability, and workflow risk transfer.",
            "pillar": "Future Beliefs",
            "viral_relevance_score": 82,
        }

        enriched = enrich_signal(signal, persona_id="ved")

        self.assertIn("source_quality", enriched)
        self.assertGreaterEqual(enriched["source_quality"]["authority_score"], 70)
        self.assertEqual(enriched["known_entity"]["entity_type"], "known_company")
        self.assertEqual(enriched["known_entity"]["audience_awareness"], "high")
        self.assertGreater(enriched["platform_fit"]["linkedin"], enriched["platform_fit"]["tiktok"])
        self.assertIn(enriched["content_type_router"]["recommended_format"], {"direct_camera", "linkedin_post", "x_thread", "company_pov", "carousel", "image_asset", "founder_log"})
        self.assertTrue(enriched["ved_phrase_check"]["has_core_phrase"])
        self.assertTrue(enriched["helixar_bridge"]["should_adapt"])
        self.assertEqual(enriched["content_risk"]["level"], "medium")

    def test_parse_approval_queue_extracts_decisions_and_negative_memory(self):
        from parse_approval_decisions import parse_queue_text, decisions_to_negative_memory

        queue = """
## 1. Generic AI tool launch
**Decision:** kill
### 4. Hook options
1. AI will change everything.
### 10. Approve / revise / kill
- [ ] Approve
- [ ] Revise
- [x] Kill
Kill reason: generic

## 2. Workflow trust shift
**Decision:** approve
### 4. Hook options
1. AI adoption is not a model problem anymore. It is a trust problem.
### 10. Approve / revise / kill
- [x] Approve
- [ ] Revise
- [ ] Kill
"""
        decisions = parse_queue_text(queue)
        self.assertEqual(decisions[0]["decision"], "kill")
        self.assertEqual(decisions[0]["reason"], "generic")
        self.assertEqual(decisions[1]["decision"], "approve")
        negative = decisions_to_negative_memory(decisions, run_date="2026-07-01", persona_id="ved")
        self.assertEqual(len(negative), 1)
        self.assertEqual(negative[0]["killed_topic"], "Generic AI tool launch")

    def test_weekly_review_uses_published_posts_metrics_decisions_and_hook_bank(self):
        from build_weekly_review import build_review

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "data/publishing").mkdir(parents=True)
            with (root / "data/publishing/published_posts.csv").open("w", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=["date", "platform", "account", "content_package_id", "topic", "pillar", "hook", "url", "posted_at", "notes"])
                writer.writeheader()
                writer.writerow({"date": "2026-07-01", "platform": "linkedin", "account": "ved", "content_package_id": "pkg1", "topic": "Workflow trust", "pillar": "Future Beliefs", "hook": "AI adoption is not a model problem anymore. It is a trust problem.", "url": "https://example.com/post", "posted_at": "2026-07-01T09:00:00Z", "notes": ""})
            (root / "data/metrics/2026-07-01").mkdir(parents=True)
            (root / "data/metrics/2026-07-01/manual_metrics.json").write_text(json.dumps({"posts": [{"content_package_id": "pkg1", "views": 1000, "shares": 40, "saves": 60, "reposts": 10, "quote_posts": 5, "high_intent_comments": 12, "dms": 3}]}))
            (root / "data/memory").mkdir(parents=True)
            (root / "data/memory/hook_bank.json").write_text(json.dumps({"hooks": [{"hook": "AI adoption is not a model problem anymore. It is a trust problem.", "status": "winner", "pillar": "Future Beliefs"}]}))
            (root / "data/approval_queue/2026-07-01").mkdir(parents=True)
            (root / "data/approval_queue/2026-07-01/decisions.json").write_text(json.dumps({"decisions": [{"decision": "kill", "topic": "Generic tool", "reason": "generic"}]}))

            result = build_review(root, "2026-W27", persona_id="")
            text = Path(result["output"]).read_text()

        self.assertIn("Structural Virality Score", text)
        self.assertIn("Workflow trust", text)
        self.assertIn("Generic tool", text)


if __name__ == "__main__":
    unittest.main()
