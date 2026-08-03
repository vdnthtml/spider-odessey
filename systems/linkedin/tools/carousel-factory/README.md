# LinkedIn Carousel Factory

A local, template-first production pipe—not a dashboard and not an agent.

```text
profile headline + audience state + owner voice
→ source/proof
→ candidate quality gate
→ panel contract
→ editable HTML
→ PNG + multipage PDF
→ QA + hashes
→ human approval
→ manual publication
→ owner analytics → next decision
```

## What it blocks

The build exits before rendering when the spec lacks:

- headline/topic coherence
- explicit ICP and Know/Like/Trust job
- funnel job
- meaningful problem
- source/proof and authority calibration
- hook mechanism and complete payoff
- voice markers
- carousel suitability
- one CTA job
- measurement hypothesis
- publication hook, cover bridge, ≤120-word caption and alt text
- proof for numeric, authority or attributed claims
- proof IDs resolved only through a separate trusted registry with SHA-256 and enumerated permitted use
- exact trusted bindings for every load-bearing title, body, bullet, statistic, hook and caption
- cover/proof/framework/payoff/CTA order and claim binding
- governed CTA job plus exact caption/slide CTA coherence
- mobile density limits

A pending profile audit is retained as a conversion-leak warning. It does not pretend the banner/headline/About/Featured layer is approved.

## Codex + ChatGPT/Hermes role split

### ChatGPT/Hermes judgment pass

1. Read owner evidence, voice and current profile context.
2. Define ICP, KLT job, funnel job, authority ceiling and conversion action.
3. Produce three materially different routes.
4. Select/recommend a champion with inspectable reasons.
5. Write the proof-bound JSON spec and keep final copy/asset approval pending.

### Codex production/verification pass

1. Inspect the spec and every proof ID.
2. Run tests and the candidate gate.
3. Render/edit HTML/CSS without changing strategy or claims silently.
4. Export PNG/PDF, QA and hashes.
5. Verify page count, dimensions, overflow and exact manifest.

Neither model approves publication. Vedant approves the exact caption and exact asset, then publishes manually.

## Build

```bash
npm run carousel:build -- \
  --spec tools/carousel-factory/specs/lp-002.json \
  --registry tools/carousel-factory/registry/trusted-evidence.json \
  --evidence-root '/absolute/path/to/approved/evidence' \
  --theme war-room-ledger \
  --out '/absolute/stable/output-pointer'
```

The submitted spec contains proof IDs only. Proof paths, digests, status, permitted use, authorized claims and exact rendered copy live in the separately reviewed registry. `--evidence-root` supplies the portable root beneath which registry-relative evidence files must resolve without symlinks or traversal.

Themes:

- `war-room-ledger` — warm, blunt founder/operator direction selected for the LP-002 candidate
- `signal-dark` — strong-fit systems/operator direction
- `editorial-bone` — divergent editorial direction
- `proof-light` — conservative evidence direction

Outputs:

- `source.spec.json`
- `deck.html` — editable source
- `slide-01.png` …
- `LP-002-<theme>.pdf`
- `caption.txt`
- `alt-text.txt`
- `qa-report.json`
- `manifest.json` — hashes plus explicit `environment_class`, `approval_state`, and a QA/security receipt; generated candidates remain unapproved for publication

The P00 command above is a `controlled_p00_direct` invocation. It does not claim that an application-to-factory adapter or background job exists.
- `manifest.json`

The `--out` path is an atomic relative symlink to a read-only immutable version under `.<name>.versions/`. A successful build creates and verifies a new version before switching the pointer. A failed build leaves the prior pointer continuously readable. Legacy mutable output directories are refused rather than deleted or silently migrated.

## Verification

```bash
node --test tools/carousel-factory/tests/*.test.mjs
npm run build
```

The suite includes manifest traversal/symlink attacks, evidence ancestor symlinks and pathname swaps, prototype-key themes, exact-content drift, unauthorized proof use, panel/CTA order, atomic pointer failure, immutable output, Chromium cleanup, PNG dimensions and structurally parsed PDF page dimensions.

Run a real smoke export and inspect the PNGs before considering a carousel ready. A green claim gate does not mean the design is good; a good-looking design does not mean the topic will distribute.
