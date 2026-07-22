# Repository operating boundary

This independent repository implements only the fixture-mode Athena + Narayan content-distribution MVP.

## Non-negotiable safety
- `NO_AUTO_POSTING=true`, `ALLOW_NETWORK=false`, `ALLOW_EXTERNAL_WRITES=false`.
- Never add HTTP clients, platform/CMS/email SDKs, credentials, live adapters, DNS fallback, or real persona/customer data.
- Synthetic evidence uses `.invalid`; generated action counters are always zero.
- Mutations are local SQLite records or sanitized manual-export files under `exports/` only.
- No publish/send/schedule/upload/reply/DM/like/comment/repost route may function.
- Human approvals bind to exact hashes; persona/tenant/brand/track scope never falls back.

## Engineering
Use strict TDD. Run `make check`. Do not commit unless explicitly directed.
