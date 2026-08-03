# Canonical Serialization and Content Hashes

The v1 canonical profile is UTF-8 JSON with lexicographically sorted object keys, no insignificant
whitespace, no ASCII escaping, deterministic RFC3339 UTC timestamps, decimal amounts encoded as
strings, and rejection of NaN/Infinity and naive datetimes. Arrays preserve order.

Content identifiers are `sha256:<lowercase hex>` over the canonical bytes. Action fingerprints hash
the tenant, connector, operation, target, payload, policy, grant, and approving
actor, economic cap, currency, and approval expiry. A changed field requires new authority.
