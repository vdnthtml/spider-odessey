# Deterministic demo reset

Run `make demo-reset` from the RAPID-01 worktree. The command:

1. creates the repository-local Python environment when absent;
2. transactionally clears the nine logical SQLite tables;
3. restores fixture clock `2026-01-15T12:00:00.000000Z`;
4. restores HubSpot/Webflow simulator state;
5. creates exactly `RL-001`, `RL-002`, and `RL-003`;
6. leaves approvals, effects, receipts, and outcomes at zero.

The database is disposable runtime state at `apps/api/data/rapid-demo.sqlite3` and is ignored by Git.
