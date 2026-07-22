---
name: linkedin-publication-operations
description: "Log manually published LinkedIn posts into governed workbooks and Dystopia with identity, provenance, decision integrity, and evidence-calibrated analytics."
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [linkedin, publication, operations, provenance, analytics, approval]
    related_skills: [ved-linkedin-post-system, ved-viral-os, personal-brand-distribution-systems]
---

# LinkedIn Publication Operations

## Purpose

Use this skill after an owner manually publishes a LinkedIn post and asks to log it, bind its URL, record decisions, or establish a measurement record. This governs operational truth after publishing; it does not write post copy or automate publishing.

The core rule:

```text
owner report + public identity → governed record → receipt → observed analytics
```

Never turn a report into invented timestamps, analytics, outcomes, or permissions.

## When to use

Use for:
- logging an owner-supplied LinkedIn post URL;
- updating a post/workbook lifecycle after manual publication;
- binding an attached carousel/PDF/caption to its public post;
- recording owner YES/NO content-operation decisions;
- creating a Dystopia publication receipt;
- preparing a post for later evidence-based analytics import.

Do not use for drafting copy; use `ved-linkedin-post-system` for that.

## Required inputs

Before writing, identify:

1. The governed publication record (for example, a `POST_LOOP` row / loop ID).
2. The exact owner-supplied URL or a verified LinkedIn post URL.
3. The final caption and asset version that was actually published.
4. The evidence status of the platform timestamp and analytics.
5. Any owner decisions being changed, including which fields were already explicit.

If an input cannot be evidenced, label it unknown. Do not guess.

## Publication identity workflow

### 1. Preserve source provenance

Store:
- the owner-supplied URL as receipt provenance;
- a canonical URL without tracking query parameters as the publication URL;
- the time the owner reported publication, distinctly from the platform publication time.

Removing `utm_*` and other share parameters is allowed for the canonical URL only; do not replace the original source URL in the receipt.

### 2. Bind only explicit identifiers

Extract a LinkedIn UGC URN only when the URL explicitly contains it. For example:

```text
...-ugcPost-7485688542082408449-...
→ urn:li:ugcPost:7485688542082408449
```

Do not invent a different activity ID, author ID, timestamp, or post type.

### 3. Record the package fingerprint

Bind the exact final material:
- final caption text or its SHA-256;
- carousel/PDF/media SHA-256;
- asset filename/version;
- source/research packet(s) if relevant.

This prevents a generic post record from being attached later to a changed draft.

### 4. Use evidence-calibrated lifecycle states

Choose a state that makes gaps visible. For example:

- `published_owner_reported_identity_pending` — owner reports posting, URL/URN not yet bound;
- `published_identity_bound_timestamp_pending` — URL/URN bound, platform time unavailable;
- `published_observed` — URL, identity, timestamp, and observed platform data recorded.

Do not use a completed/observed state just because a URL exists.

### 5. Keep unknown fields unknown

If the public page is sign-in gated or otherwise does not expose a reliable platform timestamp:
- leave `published_at` null;
- record why it is unverified;
- do not substitute the owner-report time.

Likewise, leave impressions, reach, reactions, comments, followers, leads, and outcomes blank until observed evidence is supplied. Zero is a measurement, not a placeholder.

## Owner decision ledger workflow

When the owner answers pending YES/NO questions:

1. Read the canonical ledger first.
2. Identify all rows with no explicit answer.
3. Apply the owner’s instruction only to those rows when they say “all other/pending questions.”
4. Preserve every existing YES or NO exactly as recorded.
5. Timestamp only newly answered rows with the owner-instruction time.
6. Update the canonical JSON/ledger and the governed workbook atomically.
7. Report totals by `YES`, `NO`, and `UNRESOLVED`.

### Permission boundary

A YES permits only the action described by its row. It never authorizes:
- publishing without the owner’s approval of that exact final asset and caption;
- making a claim beyond the stated scope;
- treating unknown analytics as success;
- using a record outside any redaction/proof/consent boundary.

## Dystopia receipt standard

Create or update a dated receipt containing:

| Field | Requirement |
|---|---|
| Publication record | Loop/post ID and lifecycle state |
| URL | Canonical URL plus owner-source provenance |
| Identity | Evidenced UGC URN, if present |
| Timestamp | Exact platform value or explicit unknown reason |
| Package | Caption/media fingerprint and version |
| Analytics | Evidenced values only; explicit pending state otherwise |
| Decisions | Newly changed IDs, preserved IDs, and YES/NO/unresolved totals |
| Links | Workbook, asset package, research source, and receipt wikilinks |

Update the daily log and current-state note when the change materially affects the operating system. Keep Obsidian wikilinks intact.

## Website / local control-room synchronization

If the website imports a fixed Dystopia owner-decision packet:

1. Keep the packet endpoint read-only and restricted to trusted local origin/client paths.
2. Validate the schema before merging data into persisted app state.
3. Use identity-based upsert logic; do not duplicate rows on re-sync.
4. Display `YES`, `NO`, and `UNRESOLVED` distinctly.
5. Avoid hard-coded counts or consequences in UI copy; derive displayed state from the current canonical ledger.
6. Test endpoint payload totals, import behavior, re-sync idempotence, migration, and build after changing the packet.

## Verification checklist

- [ ] Canonical URL resolves or is retained exactly as owner supplied.
- [ ] UGC URN is derived only from explicit URL evidence.
- [ ] `published_at` is observed or null with a stated reason.
- [ ] No analytics/outcomes are fabricated or represented as zero.
- [ ] Final caption and asset hashes match the published package.
- [ ] Existing explicit decisions are preserved.
- [ ] New decisions are timestamped and total counts reconcile.
- [ ] Workbook is re-opened after save and expected fields are verified.
- [ ] Website endpoint/import tests and production build pass when code changed.
- [ ] Receipt, daily log, and current-state note link to the same governed record.
