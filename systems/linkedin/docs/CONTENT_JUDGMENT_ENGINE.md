# Content Judgment Engine

Status: implemented contract  
Date: 2026-07-19

## Why this layer exists

A reference-to-draft generator is not enough. The system must decide:

1. what evidence is trustworthy;
2. what the reader will receive;
3. why the opening earns the second line;
4. which facts and experiences prevent generic AI output;
5. what response the CTA is designed to produce;
6. which candidate is worth human revision;
7. what the actual account result teaches next.

The engine is a judgment and learning layer, not a claim that it can reverse-engineer LinkedIn's private ranking weights.

## Correct end-to-end map

```text
PUBLIC PLATFORM DISCLOSURE
+ LIVE REFERENCE PACKETS
+ VEDANT-OWNED SOURCE / PROOF
+ READER JOB + FUNNEL JOB
        |
        v
CONTENT REWARD MAP
  - verified platform behavior
  - cross-account/reference hypotheses
  - Vedant account-local evidence
        |
        v
GENERATION BATCH
  exactly three routes with different:
  - perspective
  - hook mechanism
  - retention bridge
  - delivery style
  - content archetype
  - funnel job
  - CTA intent
        |
        v
HOOK LAB -> VALUE GATE -> HUMANITY CHECK -> CTA LAB
        |
        v
HUMAN-SELECTED CHAMPION
  - final words edited by Vedant
  - claim checks complete
  - manual publish
        |
        v
OWNER DATA
  - account snapshots
  - per-post snapshots
  - visible comments
  - qualified actions
        |
        v
MATCHED-COHORT LEARNING
  - what was distributed?
  - what created retention?
  - what was saved/sent?
  - what produced substantive comments?
  - what moved the right people?
```

## Evidence and value map

| Source | Acquisition | What it actually exposes | Value produced | May support | Must not support |
|---|---|---|---|---|---|
| LinkedIn Corporate News, Engineering and Help | Public pages; cited URL and capture date | LinkedIn's stated Feed goals, system architecture, creator guidance and data-access rules | Platform priors and compliance boundaries | "LinkedIn says it is reducing generic/recycled/click-driven posts" | Private weights, exact thresholds or guaranteed reach |
| 360Brew arXiv record | Public abstract only | A withdrawn report describing a 150B-parameter **research pre-production** ranking/recommendation model and offline results | Architectural context: semantic textual interfaces can unify recommendation tasks | "LinkedIn researchers explored this direction" | "360Brew is the live LinkedIn algorithm" or content-format prescriptions |
| Vedant-added reference post | Exact URL plus human-entered text, hook, format, visible metric and observation date | One public exemplar at one time | Hook, delivery, proof and CTA mechanisms to test | "This reference uses mechanism X" | Causality, private impressions or universal algorithm rules |
| Daily public market radar | Public official docs, company/product pages, public search results, GitHub, Hacker News, Product Hunt and permitted public Reddit pages | Emerging tools, language, objections, releases, artifacts and demand signals | Source candidates, proof leads, contrarian tensions and timely questions | "Several current sources repeat this problem" with citations | Automated LinkedIn feed monitoring, fake trend counts or popularity claims without samples |
| Vedant Brain | Interview answers, corrections, voice rules, decisions, failures, stories and proof supplied by Vedant | First-party thinking and lived evidence | Voice, scar, judgment, exact constraints and claim ownership | First-person claims supported by the source | Invented experience, emotion, revenue, customers or results |
| Vedant's repositories and artifacts | Local files/Git history or public repository URLs with explicit scope | Commits, tests, receipts, defects, architecture and real implementation decisions | Inspectable proof and operator mechanisms | Demonstrated build/process claims | Business outcomes not present in the artifact |
| LinkedIn Creator Analytics export | Owner-downloaded XLSX/CSV | Account/post performance made available by LinkedIn | Account-local delivery and outcome snapshots | Time-scoped account learning | Missing fields as zero; lifetime totals as sprint totals |
| Official LinkedIn member analytics API | Approved app, owner OAuth and approved scopes | Approved member post/profile/follower metrics | Automated append-only snapshots | The returned date-scoped metrics | Public-profile inference, absent scopes or guessed URNs |
| Owner-visible comments | One-comment-per-line paste now; reviewed CSV later | Exact comments Vedant can see | Questions, objections, artifact demand, experience and disagreement | Account-local semantic response classification | Scraping, commenter identity inference or private intent |
| Manual conversion ledger | Vedant-entered qualified replies, profile conversations, repository visits and applications | Known downstream outcomes | BOFU quality and career-positioning evidence | Explicit user-confirmed conversions | Automated attribution or hidden LinkedIn behavior |

## 360Brew boundary

The arXiv page currently says:

- the paper is withdrawn;
- the model was described as a **research pre-production model**;
- it covered more than 30 predictive tasks;
- comparisons were offline;
- the record contains an administrative license-rights note.

Therefore 360Brew contributes one idea only: LinkedIn research has explored foundation-model ranking with textual representations of members, behaviors and social connections. It is not production Feed documentation and cannot identify today's winning hook, format or CTA.

The current first-party Feed sources include LinkedIn's March 12 and June 4, 2026 corporate updates. LinkedIn says it is:

- using more advanced models to understand post topics and changing member interests;
- acting against automated comments and inauthentic engagement;
- reducing recycled, generic and click-driven posts;
- optimizing for relevant, authentic professional conversation rather than a popularity contest.
- making content that appears AI-generated **and lacks clear perspective** less likely to spread widely beyond the author's immediate network; this is not an AI ban or a guarantee that “humanized” copy will receive reach.

Sources:

- <https://news.linkedin.com/2026/ImprovingTheFeed>
- <https://news.linkedin.com/2026/keeping-conversations-real-on-linkedin>
- <https://www.linkedin.com/blog/engineering/feed/engineering-the-next-generation-of-linkedins-feed>
- <https://arxiv.org/abs/2501.16450>

## Content Reward Map

The UI uses three visible evidence tiers.

### Tier 1 — verified platform behavior

Stable enough to influence every candidate:

- one legible professional topic;
- semantic fit between author, post and likely reader;
- a next line that rewards the opening rather than baiting it;
- original detail, perspective or proof;
- no automated or inauthentic engagement;
- no assumption that raw popularity equals relevance.

### Tier 2 — reference-market evidence

Every retained reference becomes a structured packet:

```text
URL
captured_at
exact opening
hook mechanism
retention bridge
perspective
format/delivery
proof type
CTA intent
visible public response
why-it-might-work
unsupported inference
confidence
expiry
```

A reference is a hypothesis generator. It never becomes a template to paraphrase.

### Tier 3 — Vedant account proof

Only owner-authorized, date-scoped outcomes decide what Vedant should repeat. Use cohorts, not isolated winners.

Minimum useful comparison:

- at least three posts in the same funnel/job family;
- compare hook mechanism, proof type, delivery and CTA;
- normalize by follower baseline and observation window where possible;
- retain missing metrics as `null`;
- label small samples exploratory.

## Hook Lab

A generated hook must include:

| Dimension | Question |
|---|---|
| Semantic fidelity | Does the post body deliver the topic named in the hook? |
| Source support | Can Vedant's source or attached proof support the claim? |
| Specificity | Is there a decision, number, constraint, mechanism or consequence? |
| Tension | Is there a real unresolved contradiction, cost or mistake? |
| Retention bridge | Does line two pay off the opening and lead into evidence? |
| Claim safety | Is certainty proportional to evidence? |
| Non-genericity | Could this opening belong only to this source and point? |

Current mechanisms:

- reversal;
- costly mistake;
- specific observation;
- open loop;
- operator rule;
- proof first.

The engine preserves the hook and retention bridge as separate fields. Swapping a hook updates the first two paragraphs rather than silently rewriting the whole post.

## Value Gate

A post does not become strong because it sounds clean. It must pass seven components:

- source integrity — 15;
- lived detail — 20;
- inspectable proof — 20;
- causal mechanism — 15;
- reader utility — 15;
- specificity — 15;
- claim safety — 10.

The post is blocked when it lacks lived detail, inspectable proof or a mechanism. If proof does not exist, it must be labeled as opinion or working hypothesis instead of being polished into certainty.

## Humanization without retention loss

Humanization is not fake typos, random slang or adding "bro." That reduces trust and information density.

### Preserve

- the strongest opening;
- facts, numbers, names and constraints;
- causal mechanism;
- sequence of events;
- artifact/proof references;
- reader payoff.

### Remove

- stock scene-setting such as "in today's rapidly evolving landscape";
- generic importance claims;
- tidy three-part scaffolding;
- false contrasts and inflated language;
- repetitive transitions;
- symmetrical, over-polished paragraph rhythm;
- engagement-bait questions.

### Add only from real sources

- the exact failure;
- the decision Vedant made;
- what surprised him;
- what changed afterward;
- unresolved uncertainty;
- the sentence he would actually say aloud.

The local humanization pass is deliberately conservative: it removes known scaffolding without fabricating personal texture. Before apply, it builds and audits retained anchors for the exact hook, any verified claim/proof text present in the draft, every number, an explicit promised-value phrase and the CTA. A failed audit or stale proposal is blocked; a passing proposal and its receipt are persisted. The Humanity Check then reports first-person ownership, concrete detail, sentence-length variation, causal mechanism and detected AI tells.

## CTA Lab

A CTA must have a response job.

| CTA intent | Intended response | Primary evidence |
|---|---|---|
| Conversation | Specific experiences, objections and questions | Substantive comment classification |
| Save/send | Future-use intent or peer relevance | Saves and sends/shares where available |
| Proof inspection | Artifact verification | Link clicks, repository visits, evidence-based replies |
| Qualified reply | Exact active constraint/problem disclosure | Qualified comments, owner-confirmed conversations |
| No CTA | Let the claim land without artificial engagement | Completion, quality responses and downstream profile action |

Do not infer CTA causality from one post. Candidate generation may explore many axes. Controlled follow-up experiments should hold pillar, funnel job, proof and delivery roughly constant while changing one CTA or hook mechanism across matched observation windows.

## Candidate and champion contract

Each generation batch must contain exactly three candidates that vary strategically, not cosmetically:

- contrarian mechanism;
- first-person scar;
- artifact/proof;
- framework;
- market teardown;
- prediction;
- operator rule;
- identity/belief;
- before/after;
- evidence invitation.

Every candidate stores its perspective, hook, retention bridge, delivery style, funnel stage, CTA intent, value score, humanity score and missing evidence.

Machine readiness is a recommendation. Vedant alone selects the champion. The selected champion is displayed prominently with its full hook, bridge, tags and score. Final copy remains human-owned.

## Free account/post/comment learning path

No paid tool is required for the first reliable loop:

1. Download LinkedIn Creator Analytics XLSX/CSV.
2. Import account/post metrics through Settings & Data.
3. Confirm the published post URL manually.
4. Paste owner-visible comments one per line on the published post.
5. The local classifier retains question, artifact request, lived experience, disagreement, agreement or unknown with confidence.
6. Log downstream qualified action manually when it is known.
7. Compare matched cohorts weekly.

The official API remains the optional automation path after LinkedIn approval. Public-profile scraping, session-cookie extraction, engagement automation and fabricated private metrics remain prohibited.

## Backend research mechanism

The daily radar should return evidence packets, not a pile of links:

```text
source_url
source_type
published_or_observed_at
exact_evidence
problem_or_shift
who_it_matters_to
why_now
Vedant_connection
possible_claim
claim_boundary
proof_lead
candidate_archetypes
hook_tensions
confidence
expiry
```

Priority public sources:

- LinkedIn Corporate News, Engineering and Help;
- GitHub releases, issues and inspectable repositories;
- Product Hunt product pages and public reception;
- Hacker News technical discussion;
- permitted public Reddit threads for exact pain language and objections;
- company product, pricing, changelog, research and careers pages;
- Vedant-added reference URLs.

The research mechanism should not directly generate final prose. It supplies a source packet. Final generation requires one Vedant-owned source and the Value Gate.

## Non-negotiable rules

1. No claim that 360Brew powers the live Feed.
2. No universal "LinkedIn rewards format X" claim from a benchmark or single reference.
3. No generated first-person experience without Vedant-owned source material.
4. No generic AI polish counted as humanization.
5. No hook without a retention bridge.
6. No CTA without a declared response job.
7. No candidate batch made of paraphrases.
8. No machine-selected champion treated as approved.
9. No missing analytics converted to zero.
10. No account-level conclusion from one winner.
11. No automated comments, engagement pods, DMs or publication.
12. No final content produced from market data alone; real value requires Vedant thought, proof or an explicit evidence-led teardown.
