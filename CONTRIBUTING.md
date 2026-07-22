# Contributing

1. Work on the correct `work/*` branch.
2. Do not commit secrets, owner-private packets, analytics exports, runtime state, dependencies, or generated build output.
3. Preserve channel and persona isolation.
4. Add tests before changing shared contracts or execution behavior.
5. Require exact digest-bound approval for live actions.
6. Run the engine's own unit/build/integration gates.
7. Run a secret scan over the complete Git history before merging.
8. Record what is working, gated, missing, and intentionally absent.
9. Use pull requests; do not force-push `main`.
