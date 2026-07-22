# Product Operating Contract

> **V1 freeze — 2026-07-20:** The product is the local post-to-decision learning loop, not the number of screens or integrations. The canonical current contract is [`V1_LEARNING_LOOP_CONTRACT.md`](./V1_LEARNING_LOOP_CONTRACT.md). No new channels, collectors, auth, workers, deployment, dashboards, CRM, users or agents until one real Source → Experiment → Publication → Analytics → Outcome Review → Decision cycle explains the next experiment.

This contract defines the boundary between Vedant and the content system. It is derived from the Dystopia agent architecture and is enforced in the interface.

## Human-owned decisions

- persona;
- target audience;
- promised value;
- explicit Vedant thoughts, proof, scars, voice principles, and feedback decisions;
- narrative direction;
- final text and images;
- approval;
- manual publishing on LinkedIn;
- one **Posted** confirmation after publishing.

These controls live primarily in Content Studio. Schedule exposes only the decision of which post should publish on which date.

## System-owned state

- validation and analysis of human-supplied, locked reference facts; the system does not fetch/scrape LinkedIn HTML;
- media analysis, text analysis, and pattern connections;
- evidence grading and claim checks;
- draft structure and derivative generation;
- experiment context and production readiness;
- impressions, reach, engagement, conversions, and checkpoint deltas;
- daily performance refresh and optimisation;
- lineage between references, patterns, generated posts, posted work, and learnings;
- durable Dystopia/Obsidian/Hermes memory.

System-owned values are presented as solid read-only state. Missing values appear as **Unknown**, never as editable fields.

The system may connect explicit Vedant sources to external evidence, patterns, posts, and results. It may never infer or fabricate Vedant's thinking. DEMO sources cannot authorize a REAL post.

## Source-to-value contract

The shortest operating path is:

`verified feed model → explicit Vedant source → external or verified first-party evidence → ICP + promised value → human-edited post → manual publishing → official result → experiment decision`

Each content piece derives one `ContentValuePath` projection from existing state. It contains:

- Vedant Brain source records and external reference records;
- reusable patterns;
- persona → ICP → promised-value semantic match;
- a format-specific observable-signal hypothesis;
- an experiment threshold or fallback measurement contract;
- the latest verified result and one next action.

Approval is blocked when the explicit Vedant source is missing, evidence is missing, a REAL post relies on DEMO sources, final copy is empty, or a claim is unverified. A blank post is genuinely source-free and remains blocked until the source ledger is completed.

## LinkedIn evidence boundary

The application operationalizes disclosed signals—semantic relevance, consumption/long dwell, active interaction, freshness, and affinity—without inventing exact weights. The statement that 360Brew powers the live feed remains unconfirmed. Format, timing, and hook recommendations are account-specific hypotheses until Vedant's normalized outcomes support a decision.

Performance keeps three scoreboards separate:

1. algorithm delivery;
2. useful audience resonance;
3. qualified ICP movement.

The current readout is observational and always carries `n`; it never labels correlation as causal proof.

## Publishing boundary

The product does not auto-publish. `Posted` means “Vedant confirms this already went live on LinkedIn.” That event creates the local timestamp, updates the post lifecycle, and schedules the next approved analytics sync.

Profile-level official snapshots may update sprint totals, but they do not mark every tracking post Measured. A post is Measured only when approved post-level analytics produce a `Measurement` linked to that post.

## Canvas model

The knowledge canvas shows lineage, not proven causality:

`LinkedIn reference → derived pattern → generated/posted content → measured result → Dystopia memory`

A connection means the downstream item used the upstream item as evidence or inspiration. It does not claim the reference caused performance.

The canvas is an operating surface, not a decorative map:

- selecting a node highlights its direct evidence and output path;
- the inspector explains the reusable principle, source count, posts shaped, measured result, and next recommended test;
- **Build the next post** creates a draft with the selected pattern and its source IDs already attached;
- result nodes retain the latest cumulative snapshot per post, so connected output is not double-counted;
- strategic connections with a principle, value statement, and next move outrank shallow automatic tags such as format.

Automatic connections remain hypotheses. A format, hook, mechanism, or repeated topic may appear as an emerging pattern, but it is not presented as causal proof.

## Contribution model

The Command Center contribution grid counts actual publishing events across 12 weeks. Cell intensity combines post count and measured output; an outlined cell is planned. The grid is intentionally separate from the knowledge graph: the grid answers **how consistently did we ship?**, while the graph answers **what did the work teach the next post?**

## Preview-data honesty

Generated posts, visuals, and values demonstrate the complete product experience before live access is connected. They are always marked `DEMO` or `PREVIEW`; real LinkedIn data replaces them only through an approved source.

## Dystopia export receipt

After a successful folder sync, the website writes:

- `Resource Graph/Algorithm/linkedin-feed-operating-model.md`;
- `Resource Graph/Vedant Brain/*.md`;
- complete generated-post Markdown containing source ledger, audience/value contract, distribution hypothesis, measurement contract, latest result, and next action;
- `05_Data/LinkedIn 1M Sprint/content-graph.json` schema version 4 with algorithm model, knowledge, references, research packets, personas, ICP/value/touchpoint records, experiments, posts, derived value paths, schedule and explicit edges. Restricted owner measurements, profile analytics and third-party comment text are excluded from this general graph;
- `06_Artifacts/LinkedIn 1M Sprint/Hermes/inbox.json` schema version 2 with reference-enrichment tasks and explicit source-path blockers.

Dystopia memory is shown as retained only after a successful vault sync timestamp covers the measured result.
