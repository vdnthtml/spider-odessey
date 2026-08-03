# Ownership map

`program/ownership.json` is the machine-readable authority map. This document is its operator-facing summary.

| Area | Card owner | Owned path |
|---|---|---|
| Contracts and fixture envelope | H01 | `contracts/**` |
| Evidence, persistence, workflows, worker host | H02 | `packages/evidence/**`, `packages/workflow-runtime/**`, `apps/worker/**` |
| Policy, capability, approval, action firewall | H03 | `packages/control-plane/**`, `policy/**` |
| Connector SDK and conformance | H04 | `packages/connector-sdk/**`, `packages/connector-conformance/**`, future approved `connectors/**` paths |
| Economics, outcomes, attribution ledger | H05 | `packages/economics/**` |
| Operator UI | H06 | `apps/operator-ui/**` |
| Observability, evaluation, security baseline | H07 | `packages/observability/**`, `packages/evaluation/**`, `evals/**` |
| Platform integration | I01 | integration glue only; no owner-path behavior rewrite |
| Revenue Integrity | V01 | `domains/revenue-integrity/**` |
| Lead Recovery | V01 | `domains/lead-recovery/**` |
| Partner Revenue | V02 | `domains/partner-revenue/**` |
| RFP / Deal Desk | V03 | `domains/rfp-deal-desk/**` |
| Deal Resurrection | V04 | `domains/deal-resurrection/**` |
| Attribution Control | V05 | `domains/attribution-control/**` |
| Paid-Media Recovery | V06 | `domains/paid-media-recovery/**` |
| Lifecycle Retention | V07 | `domains/lifecycle-retention/**` |
| Margin Guard | V08 | `domains/margin-guard/**` |
| Communication Safety | V09 | `domains/communication-safety/**` |
| Second-wave integration | I02 | integration glue and cross-module fixtures only |
| Portfolio/Fleet integration | I03 | module registry, Fleet routing, shared UI glue, cross-module tests/docs |
| Independent audits | Q01, Q02 | audit tests/docs only when authorized; no self-acceptance |

H00 owns only repository bootstrap paths named in the work-card manifest. Empty directories and boundary READMEs are placeholders, not implementation completion.
