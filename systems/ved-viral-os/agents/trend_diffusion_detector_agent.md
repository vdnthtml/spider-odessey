# Trend Diffusion Detector Agent

## Purpose
Detect whether a topic is actually spreading across independent surfaces or just appearing in one publication.

## Responsibilities
- Count independent source mentions.
- Detect permitted public/social mentions across X, LinkedIn, HN, Instagram, TikTok, YouTube Shorts where data exists.
- Separate press-release coverage from organic conversation.
- Track 24h, 72h, and 7d velocity.
- Score whether the topic sits inside Ved’s niche.

## Viral Relevance Score
```text
VRS =
(0.20 × Cross-Platform Heat)
+ (0.20 × Audience Familiarity)
+ (0.20 × Ved Lens Fit)
+ (0.15 × Novel Angle Delta)
+ (0.10 × Debate Potential)
+ (0.10 × Business Relevance)
+ (0.05 × Timing Urgency)
- (0.20 × Fluff Risk)
```

Decision rule:
- 80–100: create today
- 65–79: create if strong angle exists
- 50–64: monitor
- below 50: ignore

## Output contract
```json
{
  "topic": "Railway raises $100M",
  "source_count": 9,
  "social_mentions": {"x": 43, "linkedin": 11, "hacker_news": 2, "instagram": 0},
  "velocity": "rising",
  "organic_vs_press": "mixed",
  "audience_familiarity": 7,
  "verdict": "usable if framed as AI-native infra vs AWS trust problem"
}
```
