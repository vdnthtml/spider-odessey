# Dependency evidence

## Direct open-source dependencies

| Package | Version | License | Selected evidence |
|---|---:|---|---|
| LangGraph | 1.2.9 | MIT | Local inspected source `/Users/vedantswami/Projects/helixar-oss-labs/O01-control-trust/sources/langgraph` at `b96f6170e7eddd8f9aa31375fd8c54213e478a9a`; installed from PyPI at the same version. |
| LangGraph SQLite Checkpoint | 3.1.0 | MIT | Same inspected monorepo, `libs/checkpoint-sqlite`; pinned PyPI package. |

The selected versions were installed into the repository-local `.venv`. `pip check` passed on 2026-07-30. Transitive packages are implementation dependencies, not Helixar authority surfaces. Hosted LangSmith is not configured or required by this runtime.

`LANGGRAPH_STRICT_MSGPACK=true` is set before LangGraph checkpoint imports. SQLite is the verified local/lightweight checkpoint store, not a claim of multi-process production durability.
