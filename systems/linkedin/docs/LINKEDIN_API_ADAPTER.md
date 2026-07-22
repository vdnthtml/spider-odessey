# LinkedIn Member Analytics Adapter

Status: **implemented locally and gated by official LinkedIn access**.

The product does not ask the user to type performance. Its lifecycle is:

1. edit only the post text and images in Content Studio;
2. publish manually on LinkedIn;
3. click **Posted** once to record the local publish timestamp;
4. refresh approved LinkedIn member analytics automatically, at most once every 24 hours;
5. use the newest read-only snapshot for performance and optimisation.

## Local connector

The Vite server exposes two same-origin endpoints:

- `GET /api/linkedin/status` checks whether approved analytics access is configured without exposing credentials;
- `POST /api/linkedin/sync` requests aggregate member post analytics and normalizes them into `ProfileAnalyticsSnapshot`.

Configure the local server process with:

```bash
LINKEDIN_ACCESS_TOKEN=approved_member_token
LINKEDIN_ANALYTICS_APPROVED=true
LINKEDIN_PROFILE_NAME="Vedant Swami"
LINKEDIN_VERSION=202604
```

The access token stays in the server environment. It is never accepted by a browser form and is never stored in `localStorage`.

## Official access gate

The connector uses `memberCreatorPostAnalytics` with the `r_member_postAnalytics` permission. A LinkedIn developer application, three-legged OAuth, and approval for the Community Management API program are external prerequisites. Setting the environment flag does not grant approval; it records that approval has already been obtained.

The current daily sync uses `q=me`, which returns aggregate profile/member post analytics. Exact analytics for one manually published post require its LinkedIn post URN and an entity query. The UI deliberately does not ask the user to type that URN. Exact per-post matching should be added only through a reliable official mapping—for example when a later approved publishing integration returns the created post URN.

## Metrics

The adapter requests impressions, members reached, reactions, comments, reshares, saves, sends, profile views from content, and followers gained from content. Missing values remain `null`; user-entered replacements are not permitted.

## Non-goals

This connector does not scrape LinkedIn, extract browser DOM, automate comments/reactions/DMs/connections, or accept manually invented reach. Publishing remains a deliberate user action outside the app; **Posted** only logs that action and starts the tracking lifecycle.
