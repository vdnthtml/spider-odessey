# Helixar ROI Agent OS — Repository Rules

## Current card boundary

H00 bootstrap remains the historical program base. This worktree is the separately authorized `RAPID-01` local fixture product card recorded in `program/rapid-01.json`. It may implement only the owned paths in that manifest. `contracts/**`, the historical 23-card manifest and ownership map, and the held H01 worktree remain read-only.

RAPID-01 is a local `FIXTURE` demo only. It grants no customer-data, credential, provider-account, external read/write/send, spend, money-movement, deployment, H01 acceptance, merge, or production authority.

H0 decision: `/Users/vedantswami/Projects/Dystopia/Dystopia/07_Decisions/H0 - Helixar ROI Agent OS Implementation Approval - 2026-07-30.md`
RAPID-01 decision: `/Users/vedantswami/Projects/Dystopia/Dystopia/07_Decisions/ROI Agent OS - RAPID-01 Fixture Product Work Card - 2026-08-02.md`

## Source of truth

Read `docs/architecture-pointers.md` and the linked Dystopia sources before substantive work. Dystopia stores decisions and receipts; this repository stores implementation source. Never put credentials, tokens, customer data, or secret-bearing files in either Git history or Dystopia.

## Safety defaults

- `FIXTURE` is the repository default and test mode.
- `SANDBOX`, `SHADOW`, `CANARY`, and `LIVE` exist as named modes but are not authorized by H0.
- The only currently authorized transition is `FIXTURE -> FIXTURE`; every other transition must fail closed until a new exact decision updates `program/environment-modes.json`.
- No customer data, provider accounts, external communication, CRM mutation, spend, billing change, money movement, or deployment.
- Allowed H0 fixture actions are descriptive only: case creation, deterministic owner assignment, internal task, and structured Slack-alert simulation. H00 implements none of them.

## Ownership and Git

- One card owns one branch/worktree and only the paths in `program/work-cards.json`.
- Branch names come from the work-card manifest. Worktrees live under `/Users/vedantswami/Projects/helixar-roi-worktrees/<CARD_ID-lowercase>`.
- Shared contracts are owned by H01 until v1 freeze. Other cards treat `contracts/**` as read-only unless a separately approved compatibility card says otherwise.
- I01/I02/I03 are merge owners for their declared stages. They merge dependency-complete commits one at a time and do not rewrite owner-path behavior.
- Vedant Swami retains H01 fixture-oracle acceptance and Q01/Q02 release acceptance.
- Never reset, clean, stash, move, overwrite, or reformat unrelated user work.

## Verification

Run before returning a card:

```text
python3 scripts/validate_bootstrap.py
python3 -m unittest discover -s tests -v
python3 -m compileall -q scripts tests
python3 -m tabnanny scripts tests
git diff --check
```

Use the repository's declared toolchain when later cards add one. Report unavailable tools instead of installing outside card authority. Every card writes the exact Dystopia receipt required by the implementation program.
