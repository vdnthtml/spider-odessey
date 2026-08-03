# Independent External Interface Validation

The committed H01 candidate was independently checked with:

- `openapi-spec-validator 0.9.0` against `openapi/control-plane.v1.json`;
- `jsonschema 4.26.0` using `Draft7Validator` against the official AsyncAPI 3.0.0 schema.

Exact AsyncAPI schema source:

`https://raw.githubusercontent.com/asyncapi/spec-json-schemas/master/schemas/3.0.0.json`

Expected downloaded schema SHA-256:

`1786a007ac00344a8f529e5a6fc5db786b0be6757e0b94a8b95a8a6a52b7fe9a`

Exact validation commands, run from the repository root:

```bash
curl -fsSL --max-time 120 https://raw.githubusercontent.com/asyncapi/spec-json-schemas/master/schemas/3.0.0.json -o /tmp/asyncapi-3.0.0.schema.json
printf '%s  %s\n' 1786a007ac00344a8f529e5a6fc5db786b0be6757e0b94a8b95a8a6a52b7fe9a /tmp/asyncapi-3.0.0.schema.json | shasum -a 256 -c -
contracts/.venv/bin/python contracts/scripts/validate_external_interfaces.py \
  --asyncapi-schema /tmp/asyncapi-3.0.0.schema.json
```

The project test suite also validates all 23 Draft 2020-12 schemas, every declared event payload,
all fixture records, and the OpenAPI document. Network access is not part of normal checks;
the official schema download is an independent release-evidence step only.
