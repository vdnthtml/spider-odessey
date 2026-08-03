# Scrapling web-access bridge

Status: **AVAILABLE for policy-approved public external research**.

This is an additive wrapper around the canonical bridge at `/Users/vedantswami/Projects/helixar-web-access`. The complete unmodified upstream Scrapling checkout is retained at `/Users/vedantswami/Projects/third-party/Scrapling` at commit `07a548362ff904a2837f503ed9d9f6b9dcef0195` (Scrapling 0.4.11, BSD-3-Clause).

This does not authorize scraping LinkedIn, X, Instagram, Facebook, Product Hunt, authenticated pages, cookies, sessions, private endpoints, or any site whose terms/robots disallow collection.

## Public research example

```bash
./tools/web-access/research-url   'https://example.com'   --purpose 'verify a public source'   --profile static   --output /tmp/x-agentic-system-research.json
```

Use `dynamic` for a JavaScript-rendered public page. `stealth` is denied unless the exact host has a reviewed grant in the shared policy and the operator passes `--confirm-authorized`. Every result is JSON with URL, timestamp, system, purpose, fetch profile, HTTP status, Scrapling commit, and a SHA-256 content digest. External page text is always marked untrusted data.
