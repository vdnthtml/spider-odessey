# Revenue Leak Recovery — eight-minute buyer demo

This walkthrough is synthetic, local, and `FIXTURE` only. It demonstrates product behavior; it does not claim recovered revenue, production readiness, customer-data authority, or live connector access.

## Before the call

From `/Users/vedantswami/Projects/helixar-roi-worktrees/rapid-v1`:

```bash
make demo-test
make demo
```

Open `http://127.0.0.1:8765`. `make demo` performs a deterministic reset before starting, prints the URL, and keeps the server in the foreground. Stop it with `Ctrl-C` once.

## Timed path

| Time | Operator action | Say | Proof to leave visible |
|---:|---|---|---|
| 0:00–0:45 | Open the command center. | “This is a local fixture, not a live-system claim. It found three revenue-path defects and separates one safe repair from two escalations.” | Permanent fixture banner; three leaks; estimated exposure; one repair; two escalations; five healthy simulators. |
| 0:45–1:30 | Open the leak queue. | “The queue ranks defects by actionability and exposure without pretending every defect is executable.” | `RL-001` primary; `RL-002` and `RL-003` visibly escalation-only. |
| 1:30–2:45 | Open `RL-001` and inspect Evidence & rule. | “The recommendation is deterministic. Every displayed source fact carries a canonical hash that is recomputed on read and before action.” | Three ordered source facts, their hashes, known/inferred boundary, routing rule. |
| 2:45–3:45 | Select **Review exact repair**. | “Approval binds this exact tenant, proposal, target, before/after state, idempotency key, reversibility, and expiry.” | `HubSpot owner: null → AE-West`; proposal hash; idempotency key; no combined approve-and-execute button. |
| 3:45–4:45 | Approve, then execute as two separate actions. | “The simulator executes once and independently reads the post-state before a verified receipt exists.” | Approval active, then `Workflow repair verified.` and one provider request ID. |
| 4:45–5:45 | Inspect receipt and advance seven fixture days. | “Execution, outcome, and attributed value are separate. A meeting is observed; revenue remains pending and unclaimed.” | Pre/requested/post state; receipt hash; `Observed ✓`; `Pending — not claimed`. |
| 5:45–6:45 | Return to queue, reopen `RL-001`, then refresh the browser. | “The proof is persisted, not a one-session animation. Reopen and refresh recover the same receipt and outcome without reapproval, re-execution, or a duplicate effect.” | Same receipt/outcome after reopen and refresh. |
| 6:45–7:35 | Open `RL-002`, then `RL-003`. | “Missing identity evidence blocks blind CRM creation. Unknown consent blocks email, calls, and sequences. Only internal simulations remain.” | Investigation-only message; internal task/Slack simulator boundary; no outward action. |
| 7:35–8:00 | Return to command center and stop. | “What is working: detection, evidence, exact approval, one idempotent repair, receipt, and outcome. What is absent: live systems, customer data, deployment, and booked revenue.” | Fixture banner and zero-external-effect footer; clean shutdown after `Ctrl-C`. |

## Reproduction proof

The browser regression `persisted receipt and outcome survive queue reopen and browser refresh without duplicate effects` asserts:

- receipt and outcome are visible immediately, after queue return/reopen, and after refresh;
- attributed revenue stays `Pending — not claimed`;
- persisted counters remain exactly one approval, one effect, one receipt, and one outcome;
- browser console remains clean.

The evidence-integrity regression mutates each of the six hashed evidence fields while preserving the old displayed hash. Every mutation returns stable `EVIDENCE_HASH_MISMATCH` before display or action and leaves approvals, effects, and receipts at zero.
