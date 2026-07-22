# Data Ingestion

The workspace is local-first. Human input is intentionally limited to decisions that require judgment; platform facts and performance are system state.

## LinkedIn reference intake

Resource Graph accepts a public LinkedIn URL plus **human-supplied** source facts: author, original post text, publication date, format and optional original media. The system validates the URL, stores those facts as a locked provenance record, analyzes only the supplied material and connects it to the local pattern graph. It does not fetch LinkedIn HTML or extract DOM/OpenGraph/JSON-LD metadata.

Missing reach, impressions and other analytics stay unknown. The user is never asked to invent them.

LinkedIn access is constrained by official platform permissions. The application does not scrape the LinkedIn DOM, install a browser extension, or claim unavailable private analytics.

## Publishing and automatic tracking

The live lifecycle is:

1. Vedant supplies an explicit thought, proof, scar, voice principle, or decision in Vedant Brain.
2. The system connects that source to external or verified first-party evidence, patterns, draft structure, and experiment context.
3. Vedant chooses persona, target audience, promised value, narrative, final text, and images.
4. The system exposes the semantic match, format/signal hypothesis, measurement contract, and any source or proof blocker.
5. Vedant approves and publishes manually on LinkedIn.
6. Vedant clicks **Posted** once. The app records the local publish timestamp and begins the tracking lifecycle.
7. The approved LinkedIn connector refreshes profile-level sprint analytics at most once per day.
8. A post becomes **Measured** only when an approved post-level endpoint creates a `Measurement` row for that local post. A profile snapshot never marks every tracking post measured.
9. Optimisation reads the newest per-post measurement, separates delivery/resonance/ICP movement, and writes the learning back into the graph.

There is no manual performance form. Unknown values stay `null`; they are never typed or silently converted to zero.

## Historical compatibility

The domain still understands old `manual`, `csv`, and `screenshot` provenance values so prior local records remain readable. Those paths are not exposed as performance-editing UI. New live snapshots use the approved connector.

## JSON backup and restore

The default JSON export keeps a valid versioned workspace shape but removes owner analytics, follower counts, third-party comment text and analytics filenames. A separately labeled private full backup requires an explicit warning confirmation. Restore parses, migrates supported older versions, validates required collections, and asks for confirmation before replacing local state.

## Local media and Dystopia

Uploaded media lives in IndexedDB. After folder access is granted, Resource Graph mirrors Markdown, media, graph JSON, the evidence-safe feed operating model, explicit Vedant Brain notes, complete generated-post value contracts, and a Hermes enrichment/blocker inbox into the chosen Dystopia taxonomy. The schema-v4 general graph includes the feed operating model, Vedant Brain, references, patterns, research packets, personas, ICPs, value propositions, touchpoints, experiments, posts, value-path projections, schedule and explicit edges. Exact owner measurements, profile analytics and third-party comment text remain in the restricted local application workspace. Public reference wording remains locked and cannot be reused as generated copy.

## Explicitly prohibited

No scraping, DOM extraction, automated posting, automated comments/reactions/DMs/connections, invented reach, credential capture, or private demographic inference is part of this application.
