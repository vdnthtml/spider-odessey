# Security and release audit prompt

Audit the exact staged diff and repository history. Verify no credentials, tokens, cookies, sessions, private owner packets, analytics workbooks, runtime databases, dependencies, or sensitive absolute paths were added. Produce a machine-readable findings report without printing secret values.

Then verify contract versions, tenant/persona isolation, approval digests, idempotency, suppression, rate caps, kill switch, rollback, logs/receipts, license notices, and final tests. Classify every capability as working, gated, missing, or intentionally absent. A clean fixture run is not production authorization.
