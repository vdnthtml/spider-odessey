# XOS P00 schema and migration boundary

Schema version `2.0.0` covers Source, Experiment, Publication, Analytics, OutcomeReview, Decision, Approval, ProjectionReceipt, and AuditRun. The executable validators live in `src/x_content_os/engine.py` and `src/x_content_os/validation.py`; the machine-readable contract manifest is `config/schemas/xos-v2.schema.json`.

P00 does not rewrite excluded live JSONL state automatically. `transform_legacy_record()` now performs a real, deterministic legacy-to-v2 transformation for Source, Experiment, Approval, Publication, Analytics, OutcomeReview, and Decision. `migrate_legacy_record()` transforms, runs the canonical entity validator with referential checks, and only then appends the record. Missing lineage defaults to DEMO only; missing evidence, explicit media state, timestamps, approvals, or confidence fails closed. A REAL repository query never sees ambiguous legacy data.

Migration rules:

1. Preserve original legacy IDs, bytes, timestamps, and file hashes as provenance.
2. Default missing `environment_class` to DEMO in a migration view; never infer REAL.
3. Derive only canonical hashes, explicit unknown metric slots, and migration provenance; never synthesize proof, metrics, media state, or confidence.
4. Validate the transformed entity and all available references against v2 before persisting it.
5. Never rewrite confirmed publication identity; corrections append with `supersedes_publication_id` and become the effective head.
6. Keep AutomataX code/state and Ved Viral rows outside migration inputs.
7. Keep current mutable `data/state` excluded until a separately reviewed migration run is authorized.

There is no automatic database migration in P00. The tested transformer can produce a complete canonical six-entity loop in a separately selected destination store. The JSONL file set includes `approvals.jsonl`, `projection_receipts.jsonl`, and `audit_runs.jsonl`; initialization is idempotent and environment isolation is enforced in the repository layer.
