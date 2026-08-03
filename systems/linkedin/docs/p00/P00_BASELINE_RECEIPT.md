# LinkedIn P00 baseline receipt

Captured: 2026-07-23 IST

## Repository identity

- Repository root: `/Users/vedantswami/Documents/Linkedin-ved`
- Starting branch: `main`
- Starting HEAD: `a0e58f6531b6047a48765cda97a8f66449d40599`
- P00 working branch: `codex/linkedin-p00-safety`
- Architecture package: `/Users/vedantswami/Projects/Dystopia/Dystopia/02_Projects/Autonomous Content Intelligence Operator`
- Architecture manifest: `/Users/vedantswami/Projects/Dystopia/Dystopia/05_Data/Autonomous Content Intelligence Operator/architecture-manifest.json`
- Verified architecture manifest SHA-256: `a8d535dd896ee620d6e1f929ab2741ac22aa07ed466800aba4d22441a97469d9`

The repository root was confirmed by `.git`, `package.json`, `package-lock.json`, `src/`, `tests/`, `e2e/`, `public/`, and `vite.config.ts` at the same root.

## Preserved starting state

- Tracked modifications: 15 files.
- Staged modifications: 0 files.
- Untracked files: 27 files.
- Full tracked working-tree patch: `docs/p00/evidence/starting-working-tree.patch.gz` (gzip-compressed, 46,596 bytes, SHA-256 `a15299614bfcf38168627dff6eab2c96dbee55220102212f47bde63ca6ba8998`).
- Staged patch: empty by observation; there were no staged changes.
- No reset, clean, deletion, checkout overwrite, or stash was used.

### Tracked modifications and classification

| File | Classification |
| --- | --- |
| `package-lock.json` | application dependency lock |
| `package.json` | application/build configuration |
| `src/App.tsx` | application source |
| `src/domain/persistence.ts` | application source / persistence |
| `src/domain/seed.ts` | application source / fixture seed |
| `src/domain/types.ts` | application source / contracts |
| `src/domain/vaultSync.ts` | application source / local projection |
| `src/pages/ContentStudio.tsx` | application source / UI |
| `src/pages/Knowledge.tsx` | application source / UI |
| `src/pages/SettingsData.tsx` | application source / UI |
| `src/pages/WorkingContent.tsx` | application source / UI |
| `src/styles.css` | application source / UI styles |
| `tests/app.test.tsx` | tests |
| `tests/persistence.test.ts` | tests |
| `vite.config.ts` | application/build/server source |

### Complete original untracked-file manifest and classification

| File | Classification |
| --- | --- |
| `docs/CHAT_AGENT_ARCHITECTURE.md` | documentation |
| `src/domain/carouselPresentation.ts` | application source |
| `src/domain/contentAgent.ts` | application source |
| `src/domain/ownerDecisionImport.ts` | application source |
| `src/pages/AgentChat.tsx` | application source / UI |
| `src/pages/AgentSettings.tsx` | application source / UI |
| `tests/agentEndpoint.test.ts` | tests |
| `tests/carouselPresentation.test.ts` | tests |
| `tests/contentAgent.test.ts` | tests |
| `tests/ownerDecisionEndpoint.test.ts` | tests |
| `tests/ownerDecisionImport.test.ts` | tests |
| `tools/carousel-factory/DESIGN.md` | documentation |
| `tools/carousel-factory/README.md` | documentation |
| `tools/carousel-factory/bin/build-carousel.mjs` | application tooling source |
| `tools/carousel-factory/registry/trusted-evidence.json` | governed configuration; public-source metadata and hashes only |
| `tools/carousel-factory/specs/lp-002.json` | governed candidate fixture; no credential or private runtime body |
| `tools/carousel-factory/src/export.mjs` | application tooling source |
| `tools/carousel-factory/src/factory.mjs` | application tooling source |
| `tools/carousel-factory/src/proof.mjs` | application tooling source |
| `tools/carousel-factory/src/safe-files.mjs` | application tooling source |
| `tools/carousel-factory/src/versioned-output.mjs` | application tooling source |
| `tools/carousel-factory/tests/chromium-cleanup.test.mjs` | tests |
| `tools/carousel-factory/tests/cli.integration.test.mjs` | tests |
| `tools/carousel-factory/tests/export.test.mjs` | tests |
| `tools/carousel-factory/tests/factory.test.mjs` | tests |
| `tools/carousel-factory/tests/proof.test.mjs` | tests |
| `tools/carousel-factory/tests/versioned-output.test.mjs` | tests |

No starting included file was classified as generated output, local runtime state, unrelated work, or a secret/credential. P00 evidence files added after capture are documentation/evidence.

## Ignored runtime/generated state

`.gitignore` excludes `node_modules/`, `dist/`, `.DS_Store`, `test-results/`, `playwright-report/`, `coverage/`, TypeScript build info, `.env`, and `.env.*` except `.env.example`.

Observed ignored top-level entries after verification:

- `node_modules`: 17,251 ignored files.
- `dist`: 6 ignored files.
- `test-results`: 1 ignored file.

These are runtime dependencies, generated build output, and test output and are excluded from the baseline commit.

## Credential and private-runtime scan

The tracked and proposed baseline files were scanned for private-key headers, GitHub tokens, OpenAI-style secret keys, AWS access keys, Slack tokens, and long bearer tokens. No matching credential material was found. No `.env`, PEM, key, PKCS#12, SQLite, or database file was present outside ignored dependency/build trees.

Hard-coded paths in the local Vite bridge identify fixed owner packet locations but do not copy packet contents or credentials into the repository. Those endpoints remain loopback/origin constrained.

## Pre-baseline verification

| Group | Command | Result |
| --- | --- | --- |
| LinkedIn unit/integration | `npm test -- --reporter=verbose` | PASS: 24 files, 153 tests |
| Production build | `npm run build` | PASS: TypeScript and Vite build; one non-fatal chunk-size warning |
| Browser lifecycle | `npm run test:e2e` | PASS: 3 separately invoked Chromium flows |
| Carousel factory | `node --test tools/carousel-factory/tests/*.test.mjs` | FAIL: 67 passed, 23 failed, 90 registrations; known duplicate-registration architecture and five root-cause clusters |
| Diff whitespace | `git diff --check` and `git diff --staged --check` | PASS |
| Credential scan | bounded high-confidence repository scan | PASS: 0 credential matches |

The carousel result is intentionally recorded as failing and is not summarized as an overall pass.

## Baseline inclusion decision

All 42 original porcelain entries are coherent LinkedIn application source, tests, documentation, dependency state, or carousel-factory source/configuration. They are included in the reviewed baseline so P00 can produce a separate implementation diff from the exact tree on which the defects were reproduced. Generated, ignored, and runtime files remain excluded.
