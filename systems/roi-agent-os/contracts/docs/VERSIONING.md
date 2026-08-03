# Contract Versioning and Compatibility Policy

Version `1.0.0` uses semantic versioning and strict closed-object readers.

- Patch: documentation or constraints that cannot change accepted wire instances.
- Minor: additive capability only when every declared consumer can accept it; because v1 rejects
  unknown fields, a new wire property normally requires coordinated migration and is breaking.
- Major: removed/renamed fields, new required fields, type changes, enum narrowing, changed hash
  projection, altered state transitions, or loosened tenant/approval/economic safety semantics.

Every proposed change must compare current and proposed JSON Schemas. Breaking changes are rejected
unless a separately approved compatibility card supplies a new major version, migration fixtures,
affected-owner review, and a fresh accepted contract coordinate. Domain lanes may not change v1.
