# Demo

1. Start the backend with `FIXTURE_MODE_ONLY=1`.
2. Start the frontend on port 3000.
3. Select **Reset & load 18 fixtures**.
4. Open **Opportunities**, then OA-F10.
5. Inspect provenance, freshness, score inputs, counterevidence, and falsification condition.
6. Open the metadata diff and verify its exact hashes.
7. Review the named decision and approve the dry run.
8. Inspect the immutable receipt: network calls `0`, external writes `0`.
9. Repeat approval and confirm the same receipt returns.
10. Open OA-F14 and confirm the changed target disables decisions.

Automated equivalent: `cd frontend && npm run e2e`.
