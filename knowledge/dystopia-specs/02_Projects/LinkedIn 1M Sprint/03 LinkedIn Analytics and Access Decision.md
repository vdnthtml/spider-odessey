---
tags: [project/linkedin, analytics, api, xlsx, compliance, data-ingestion]
created: 2026-07-19
updated: 2026-07-19
status: active
---
# LinkedIn Analytics and Access Decision

## Decision

Use a three-tier acquisition hierarchy:

1. approved official LinkedIn APIs;
2. official LinkedIn Creator Analytics XLSX exports;
3. a canonical user-owned post-registry workbook.

Do not use private LinkedIn endpoints, session-cookie proxies, scraping extensions or public-URL polling as a substitute for owner analytics.

## Public profile finding

Profile supplied by Vedant:

- <https://www.linkedin.com/in/vedantswami/>

On 2026-07-19, unauthenticated direct inspection reached LinkedIn's auth wall. Search indexing exposed only partial public evidence:

- indexed company/headline association: Helixar;
- indexed About opening: `I'm 19. I started Helixar because...`;
- NIT Karnataka;
- location: Surathkal;
- 500+ connections.

The live follower total was not reliably exposed. A profile URL is an identifier, not a dependable profile analytics API.

## Official post analytics

Source: [Microsoft Learn — Member Post Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/post-statistics?view=li-lms-2026-06&tabs=http)

Endpoint family: `memberCreatorPostAnalytics`

Permission: `r_member_postAnalytics`

Supported owner metrics documented in Marketing June 2026:

- `IMPRESSION`
- `MEMBERS_REACHED`
- `RESHARE`
- `REACTION`
- `COMMENT`
- `POST_SAVE`
- `POST_SEND`
- `LINK_CLICKS`
- `PREMIUM_CTA_CLICKS`
- `FOLLOWER_GAINED_FROM_CONTENT`
- `PROFILE_VIEW_FROM_CONTENT`

Single-post queries require a `ugcPost` or `share` URN. A public URL must therefore map to the appropriate LinkedIn URN before automated per-post tracking can work.

`DAILY` aggregation is not supported for every metric. `MEMBERS_REACHED`, `LINK_CLICKS`, `FOLLOWER_GAINED_FROM_CONTENT` and `PROFILE_VIEW_FROM_CONTENT` require total/lifetime-style handling within the requested range. The local data model must preserve cumulative versus daily semantics.

## Official follower/profile analytics

Source: [Microsoft Learn — Member Follower Statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/follower-statistics?view=li-lms-2026-06&tabs=http)

Endpoint family: `memberFollowersCount`

Permission: `r_member_profileAnalytics`

Supports:

- lifetime follower count for the authenticated member;
- time-bound follower statistics aggregated by day;
- profile viewers and search appearances where supported by the member profile analytics product.

Post and profile analytics use separate scopes and should display separate connection states.

## Access procedure

Official automation requires:

1. Create a LinkedIn developer application.
2. Add/request the Community Management API product.
3. Complete LinkedIn's access application in the Developer Portal.
4. Wait for approval; this is not a self-serve guaranteed entitlement.
5. Configure member OAuth with the approved post/profile analytics scopes.
6. Keep client secret and refresh/access tokens server-side.
7. Map each manually published local record to its LinkedIn post URN.
8. Sync at bounded intervals and retain request/error receipts.

The system must show `approval_required` until LinkedIn grants the scopes. It may not fake a connected state.

## Creator Analytics XLSX

Source: [LinkedIn Help — View your creator analytics](https://www.linkedin.com/help/linkedin/answer/a704175)

LinkedIn says all members have access to:

- combined post analytics;
- audience analytics;
- follower growth trends;
- follower demographics.

The desktop creator analytics UI supports `.XLSX` export for combined post analytics and audience analytics.

This is the best immediate owner-data route while API approval is pending. The website should import the file with:

- source/provenance label;
- schema/header mapping;
- preview;
- accepted/rejected row counts;
- deduplication by public URL or URN;
- correction/update behavior;
- import receipt;
- unknown values retained as null.

## Canonical post registry workbook

Required headers:

```text
post_url,title,published_at,funnel_stage,brand_pillar,reference_url,linkedin_urn
```

Recommended additional sheets/columns:

### Posts

- local post ID
- public post URL
- LinkedIn URN
- title
- published timestamp
- funnel stage
- brand pillar
- optional ICP/audience
- candidate batch ID
- champion status
- source/reference URLs
- notes

### Checkpoints

- post URL/URN
- captured timestamp
- checkpoint
- impressions
- members reached
- reactions
- comments
- reposts
- saves
- sends
- link clicks
- profile views from content
- followers gained from content
- provenance

### Audience

- capture date
- follower count
- follower change
- exported aggregate demographics
- source/provenance

## Why a public URL cannot provide daily owner analytics

The public post page may expose reactions/comments and sometimes other visible counts, but it does not reliably expose owner-only:

- impressions;
- members reached;
- saves;
- sends;
- content-attributed profile views;
- content-attributed follower gains.

Polling the public URL would therefore produce an incomplete and misleading measurement system. It would also become scraping if automated against LinkedIn HTML.

## Extension decision

LinkedIn Help states that third-party crawlers, bots, browser plug-ins or extensions that scrape or automate activity are prohibited.

An extension must be rejected if it:

- reads LinkedIn DOM/profile/post data automatically;
- uses session cookies or private endpoints;
- exports other members' data without an approved right;
- automates browsing, reactions, comments, DMs or connections;
- modifies LinkedIn behavior;
- obscures its network calls or data destination.

A candidate extension may be considered only if it:

- exports data the authenticated user can already lawfully access;
- performs no automation or scraping;
- makes permissions/data handling explicit;
- stores data locally or in a reviewed service;
- produces a portable file the user deliberately imports;
- survives a permission and network-call audit.

Until the exact extension is supplied and reviewed, its records are `untrusted_import`, not verified market evidence.

## Google Sheets status

Hermes Google Workspace check on 2026-07-19 returned:

```text
NOT_AUTHENTICATED: No token at ~/.hermes/google_token.json
```

No spreadsheet URL or file has yet been supplied. Therefore the system cannot truthfully claim live daily Sheet ingestion. Local XLSX/CSV upload can work first; Google Sheets OAuth can be configured later if the workbook moves to Sheets.

## Related

- [[02_Projects/LinkedIn 1M Sprint/00 LinkedIn 1M Impression Sprint - Control Center|LinkedIn 1M Impression Sprint — Control Center]]
- [[02_Projects/LinkedIn 1M Sprint/02 Personal Brand Distribution Engine - Operating Model|Personal Brand Distribution Engine — Operating Model]]
- [[04_Logs/Runs/LinkedIn Source-to-Value Connection - 2026-07-19|LinkedIn Source-to-Value Connection — 2026-07-19]]

#linkedin #analytics #api #xlsx #compliance #data-ingestion
