# Helixar ROI Agent OS

One governed ROI Agent OS monorepo with a shared production kernel and ten bounded economic domain paths.

Current branch status: `RAPID-01` implements a local-only, API-backed Revenue Leak Recovery fixture demo on top of the preserved H00/H01 history. All five providers are simulators; runtime network/provider effects, customer data and deployment remain absent. This is not H01 acceptance or production readiness.

## Approved coordinate

- H0: `H0-ROI-AGENT-OS-2026-07-30`, owned and approved by Vedant Swami
- Repository: `/Users/vedantswami/Projects/helixar-roi-agent-os`
- Worktree parent: `/Users/vedantswami/Projects/helixar-roi-worktrees`
- Initial branch: `program/bootstrap`
- Initial mode: `FIXTURE`
- Approved model profile for implementation cards: `openai-codex / gpt-5.6-sol / high / fast`
- Live activation: not authorized

## Bootstrap validation

```text
python3 scripts/generate_work_cards.py
python3 scripts/validate_bootstrap.py
python3 -m unittest discover -s tests -v
```

Check one mode transition:

```text
python3 scripts/validate_bootstrap.py --transition FIXTURE FIXTURE
python3 scripts/validate_bootstrap.py --transition FIXTURE SANDBOX
```

The second command must deny the transition and exit non-zero under the current H0.

## Repository shape

- `contracts/`: H01-owned future canonical contracts and fixture envelope
- `apps/`: future API, worker, and operator UI hosts
- `packages/`: shared platform ownership boundaries
- `connectors/`: future simulator/adapter paths; no provider implementation at H00
- `domains/`: ten bounded domain paths; no domain implementation at H00
- `policy/`, `fixtures/`, `evals/`, `infra/`, `runbooks/`: future governed surfaces
- `program/`: generated work-card DAG, ownership, and environment authority
- `scripts/`: dependency-free H00 generation and validation commands
- `docs/`: architecture coordinates and change-control rules

See `docs/architecture-pointers.md`, `docs/ownership.md`, and `docs/git-and-change-control.md` before editing.

## RAPID-01 local fixture product

From `/Users/vedantswami/Projects/helixar-roi-worktrees/rapid-v1`:

```text
make demo-reset   # identical three-case SQLite fixture
make demo-test    # backend, UI, bootstrap, browser, console, and layout gates
make demo         # production-built UI + API on http://127.0.0.1:8765
```

`make demo` prints the URL and remains in the foreground. Press `Ctrl-C` once for clean shutdown. The runtime rejects any mode except `FIXTURE`; every visible provider is a `SIMULATOR`, and no customer data, credentials, provider network calls, external effects, spend, money movement, or deployment exists.

### Eight-minute buyer path

1. Run `make demo` and open `http://127.0.0.1:8765`.
2. Establish the fixture boundary and the three detected leaks on the command center.
3. Open `RL-001`; inspect the three hash-bound source facts and deterministic routing rule.
4. Review the exact `null → AE-West` repair, then approve and execute it as separate actions.
5. Inspect the independently verified receipt and the honest value summary.
6. Advance the named seven-day meeting outcome; confirm attributed revenue remains `Pending — not claimed`.
7. Return to the queue, reopen `RL-001`, and refresh; the same persisted receipt and outcome remain reachable with one effect.
8. Open `RL-002` and `RL-003` to show the investigation-only and internal-escalation boundaries, then stop with `Ctrl-C`.

Timed narration and expected screen-level proof: `docs/rapid-v1/eight-minute-buyer-demo.md`.

Detailed boundary: `runbooks/fixture-boundary.md`. Reset behavior: `runbooks/demo-reset.md`.
