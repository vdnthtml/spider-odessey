---
tags: [project/linkedin, audience-growth, cadence, funnel, demand-learning, owner-directive]
created: 2026-07-20
updated: 2026-07-20
status: active
provenance: owner correction in Hermes chat, 2026-07-20
---

# LinkedIn Adaptive Demand-Learning Policy — 2026-07-20

> [!important] Owner correction
> Do **not** run a tidy 12-post / three-posts-per-week calendar or pretend that `12 × 100k impressions = 1M` is a forecast. The LinkedIn system exists because the world is not linear: demand, value, format and required volume change daily.

Related:
- [[00 LinkedIn 1M Impression Sprint - Control Center]]
- [[12 LinkedIn OS V1 Learning Loop Freeze - 2026-07-20]]
- [[06_Artifacts/LinkedIn 1M Sprint/CSV Inbox/README|CSV inbox contract]]
- `06_Artifacts/LinkedIn 1M Sprint/LinkedIn V1 Manual Learning Loop.xlsx` → `ADAPTIVE_POLICY`

## The operating job

```text
High-frequency publishing
→ fast monitoring of demand + value
→ retain source / format / funnel / outcome evidence
→ double down on paths that make sense
→ get away from paths that do not
→ next post changes from the evidence
```

This is the distinction from generic LLM content generation. Generic output can create posts; this system must retain account-local evidence and change the next decision.

## Cadence

- **Floor:** at least **one post per day**.
- **No ceiling:** publish more when live demand, value and the ability to learn cleanly justify it.
- **No invented conversion model:** post count alone does not imply impressions. Do not forecast 1M through an unearned average-impressions assumption.
- **No volume for volume’s sake:** every real post needs a source, a hypothesis, a format/funnel record and a later decision.

## Funnel sequence: starting hypotheses, not quotas

The point at the start is to create desire. Bold ideas, values and a distinct way of speaking should make the right people want to connect and follow before heavy conversion asks.

| Period | TOFU | MOFU | BOFU | Why |
|---|---:|---:|---:|---|
| Week 1 | 80% | 0% | 20% | There is not yet a built audience. Earn attention and identity recognition first. |
| Week 2 | 60% | 25–28% | 12–15% | Introduce mechanism/proof after discovery signals appear. |
| Week 3 | 50% | 30% | 20% | Keep discovery while expanding trust/proof. |
| Week 4 | 40% | 30% | 30% | Increase conversion only if audience/trust is actually building. |

These are **not immutable real values**. They are owner-supplied starting ideas. Adjust them daily from observed account-local evidence. If the audience is not there, shift weight back to TOFU.

A three-route candidate batch remains a decision budget, but it must create three materially different routes from the **current mix**. It must not force one TOFU, one MOFU and one BOFU route.

## Format operating prior

| Priority | Format | Rule |
|---:|---|---|
| 1 | Carousel / document | Preferred first treatment for frameworks, breakdowns and repeatable value. |
| 2 | Image + text | Use when visual proof, clarity or narrative makes the post stronger. |
| 3 | Text | A deliberate lower-priority arm; not the automatic fallback when no asset exists. |
| 4 | Video | Primarily product demos. Do not assume generic talking-head video is the reach vehicle. |

This is an owner operating prior, not a universal LinkedIn claim. Account-local measurement can confirm, refine or overturn it.

## Daily evidence and decision standard

Monitor and retain, where available:

- delivery: impressions/reach velocity and tail;
- attention movement: profile views and relevant follows;
- demand: substantive comments, requests, disagreement, saves, shares/sends and conversations;
- value: reader utility, qualified conversations and business movement;
- context: source, hook, funnel stage, format, publication time and confounders.

After each checkpoint, record:

```text
because
keep
stop
next test
confidence
evidence
```

Unknown remains `null`, never zero. Do not turn a small sample into an algorithm law.

## Workbook migration receipt

The manual workbook was updated on 2026-07-20:

- `C01`, `C02` and `C03` are answered `NO` with this policy as their rationale;
- `ADAPTIVE_POLICY` is the current owner operating authority;
- `CONTENT_BACKLOG` preserves the twelve original ideas as **unscheduled** ideas, not a month-one commitment;
- `POST_LOOP` has one reusable template row and no 12-post cap;
- route columns are `route_1`, `route_2`, `route_3`, not mandatory TOFU/MOFU/BOFU slots.

Workbook SHA-256 after migration:

```text
971286b5192e5dab5d897327185ac1183b3cc23cc065b172b89db8a292e2a067
```

Application implementation receipt: `/Users/vedantswami/Documents/Linkedin-ved` commit `747824b` — `feat: adapt LinkedIn demand learning policy`.
