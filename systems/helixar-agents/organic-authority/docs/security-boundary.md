# Security boundary

Organic Authority OA1 is a clean-room fixture mechanics proof. It is not Oracle, an Ultron migration, or a production authority agent.

Hard controls:

- startup requires `FIXTURE_MODE_ONLY=1`;
- outbound socket connections are denied in the backend process;
- fixtures use `example.com` only;
- no live adapter or executor exists;
- no connector activation, CMS, publish, submit, indexing, scheduling, credential, customer-data, Oracle identity, or Fleet route exists;
- all previews require a named local decision;
- receipts are dry-run only and report zero network calls and external writes;
- excluded Ultron connectors and history were not read or copied.

Future adapters require credential rotation, clean public-document implementations, least privilege, disabled-by-default configuration, independent review, and explicit OA2 authorization.
