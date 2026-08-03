# X P00 pre-implementation baseline receipt

- Captured: `2026-07-23` (IST workspace date)
- Governed root: `/Users/vedantswami/Projects/X-agenticsystem`
- Local repository before P00: absent; Git resolved to `/Users/vedantswami` and tracked zero X files.
- Architecture manifest: `a8d535dd896ee620d6e1f929ab2741ac22aa07ed466800aba4d22441a97469d9` (verified).
- Existing X tests: `6 passed in 0.06s`.
- Live CLI audit: `ok=true`; counts were Source 1, Experiment 1, all four downstream entities 0.
- Candidate credential scan: 31 files; 0 findings. The scan reports pattern names and file paths only, never candidate secret values.

## Pre-implementation adversarial truth

An isolated replay accepted whitespace-only proof, mismatched URL/platform ID, an invalid publication timestamp, lifecycle regression, and a second publication while `audit()` remained green. This is a recorded failure, not a valid fixture.

## Mutable state hashes (excluded from Git)

```text
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  data/state/analytics.jsonl
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  data/state/decisions.jsonl
4f0d51768ebcc931b9af19f96048f5a26fa7442d8fa525596067435125202849  data/state/experiments.jsonl
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  data/state/outcome_reviews.jsonl
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  data/state/publications.jsonl
d2792936676f4991c26367a9b4fafdc9d8d4157513c6d54df171e990565eefe2  data/state/sources.jsonl
```

## Original core implementation hashes

```text
5eaff535ec6945466fa55aa592b0609aa54e83e49e257204eb4f97ad59cf6c9a  README.md
e2cc78c7be9be3f3c0a12da8c49358ab8055dfd639c60dda012752b193fed21e  config/algorithm_evidence.json
3e428f024fc90f511822fb8ce950448bbc1bcdc5389d4e6225c456b713ad7409  examples/analytics.json
2e6abfdbd52d0a35c9f8112f4b87e64918fb1855c5588264bb806201ae1c6785  examples/publication.json
c2f0cc13c9c292c90b3edfc5bd5e818ad781db97aa36591114955e90df1dbcda  examples/review.json
6e79d215ced503bfeaf668f5a273ae28c251f00502ec7bc0eaab5d483a40eabd  examples/source.json
054830d8df1bc10540bb427628a237ec242a2fc20b718c7ed0459a289ed757c8  pyproject.toml
6d180aedc7d0c5ba1f14e3c15704e20775369ff5bd408dac36c25a7cd733a95e  src/x_content_os/__init__.py
a8b069a00be0e0515a29d1d83842b0acc662cd9b8475d07f7082b08414c8196f  src/x_content_os/cli.py
2bcf64dc0c3a740faf81ce6159efbc7c24f5fb4196873801c772f97214be70c9  src/x_content_os/dystopia.py
1d580fe9df2940959142cdff714260078e982c8bc048023bd41c0132e6b4b580  src/x_content_os/engine.py
9d03be51b60139d76714dd83216d3ec7ec3b6abe4d1765fbd6bed6a022f6fe0f  src/x_content_os/store.py
c2115c3ec27801c41bfdf9ecaf5ad848862e77bb15458ad709420be878e18ecb  tests/test_engine.py
```

Research/document hashes are preserved by the reviewed baseline Git tree; the public research manifest remains under `docs/research/MANIFEST.json`.
