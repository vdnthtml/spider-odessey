# RAPID-01 fixture boundary

## Working

- local FastAPI/Pydantic API and SQLite state;
- production-built React/TypeScript/Vite UI;
- five in-process simulators;
- deterministic three-case oracle;
- exact expiring approval, tenant scope, kill switch, idempotency, independent verification, receipt, meeting outcome, and value summary.

## Gated or intentionally absent

- customer data and provider credentials;
- provider/network reads and writes;
- external Slack/email/call/sequence sends;
- spend, billing, money movement, and deployment;
- H01 acceptance or V0/H01 compatibility;
- production auth, tenancy, connectors, or production-readiness claims.

`RL-001` is the only connector mutation. It changes only SQLite simulator state. `RL-002` never creates a CRM record. `RL-003` offers internal task/Slack simulation only. Attributed revenue remains `null / PENDING` after the fixture meeting-held observation.
