# Helixar ROI Agent OS Shared Contracts v1

This directory is the H01-owned, fixture-only contract candidate. It contains strict Python models,
JSON Schemas, deterministic serialization/hashes, the action state machine, OpenAPI and
AsyncAPI transport interfaces, generated documentation, and 40 synthetic cross-domain fixtures.

Independent interface-validator coordinates are recorded in `docs/EXTERNAL_VALIDATION.md`.

It contains no service, workflow engine, database adapter, policy engine, provider connector, model
call, UI, domain detector, customer data, credential, external communication, spend, or deployment.

Run from the repository root:

```text
PYTHONPATH=contracts/python .venv/bin/python -m unittest discover -s contracts/tests -v
PYTHONPATH=contracts/python .venv/bin/python -m roi_contracts.generator --check
```

The candidate is not accepted or frozen until the H0-named human signs the exact fixture manifest.
