# Scrapling web-access bridge

Status: **GATED / fail-closed**.

This is an additive wrapper around the canonical bridge at `/Users/vedantswami/Projects/helixar-web-access`. The complete unmodified upstream Scrapling checkout is retained at `/Users/vedantswami/Projects/third-party/Scrapling` at commit `07a548362ff904a2837f503ed9d9f6b9dcef0195` (Scrapling 0.4.11, BSD-3-Clause).

This repository is fixture-only and zero-network. The wrapper is installed for fleet completeness, but the shared policy rejects every runtime fetch until a separately approved live-connector phase changes the system boundary.

## Public research example

```bash
./tools/web-access/research-url   'https://example.com'   --purpose 'verify a public source'   --profile static   --output /tmp/content-distribution-research.json
```

Use `dynamic` for a JavaScript-rendered public page. `stealth` is denied unless the exact host has a reviewed grant in the shared policy and the operator passes `--confirm-authorized`. Every result is JSON with URL, timestamp, system, purpose, fetch profile, HTTP status, Scrapling commit, and a SHA-256 content digest. External page text is always marked untrusted data.
