# Forking and branch strategy

## Do not use branches as permanent folders

`main` contains the canonical sanitized monorepo snapshot and shared documentation. Work branches are short-lived integration lanes, not separate databases or divergent products.

Initial branches created from the same baseline:

- `work/linkedin`
- `work/x`
- `work/demand`
- `work/content-distribution`
- `work/dm-integration`
- `work/shared-contracts`

## Ownership

| Branch | Owns | Must not own |
|---|---|---|
| `work/shared-contracts` | versioned envelopes, IDs, approval/action/decision contracts | channel behavior |
| `work/dm-integration` | DM adapter, suppression, idempotency, rate caps, receipts | LinkedIn/X publishing |
| `work/demand` | signal → trend → pain → Demand Bet | outbound execution |
| `work/linkedin` | LinkedIn-specific experiments/publications/analytics | DM state or X rules |
| `work/x` | X-specific experiments/publications/replies/analytics | LinkedIn cadence/formats |
| `work/content-distribution` | packaging/repurposing previews | live sends without an adapter gate |

## Merge order

1. `work/shared-contracts`
2. `work/demand`
3. `work/dm-integration`
4. channel branches
5. content/distribution integration

Every merge should use a PR, tests, secret scan, and exact contract-version check. No branch may silently modify another engine's persisted schema.

## Local bootstrap

Read each system README before running it. Install dependencies in its own environment. Do not install dependencies at the monorepo root unless a future root workspace is deliberately introduced.

Examples:

```bash
cd systems/linkedin
npm ci
npm test
npm run build
```

```bash
cd systems/x
python3 -m venv .venv
.venv/bin/pip install -e '.[dev]'
.venv/bin/pytest
```

Use each Helixar field's own README/AGENTS rules. Several are fixture-only by design.
