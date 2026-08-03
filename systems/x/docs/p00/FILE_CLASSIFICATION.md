# X P00 file classification

Governed repository root: `/Users/vedantswami/Projects/X-agenticsystem`

This classification was completed before the local Git repository was initialized. The root is the governed boundary, but only the allowlisted core XOS files are version-controlled. Ignored material remains in place and is not moved, deleted, imported, executed, or normalized into the governed system.

| Class | Included paths | Git policy | Notes |
|---|---|---|---|
| Governed source | `src/x_content_os/**/*.py`, `pyproject.toml`, `README.md` | Track | Core local six-entity learning engine and CLI only. |
| Tests | `tests/**/*.py` | Track | Core and P00 adversarial tests. Cache/bytecode is ignored. |
| Fixtures | `examples/*.json`, `config/algorithm_evidence.json` | Track | Synthetic/manual templates; never REAL evidence. |
| Documentation | `docs/**/*.md`, `docs/**/*.txt`, `docs/**/*.json`, `docs/research/sources/2025_X_DSA_SYSTEMIC_RISK_REPORT.pdf` | Track | Governed project and public research documentation. |
| Governance/verification | `config/schemas/`, `config/capabilities.json`, `config/runtime_components.json`, `scripts/`, `.github/workflows/x-p00.yml` | Track | Versioned contracts, truthful capability state, secret/quarantine checks, and isolated CI. |
| Generated state | `data/state/`, `*.jsonl`, `generated/`, `analytics-output/`, `exports/` | Ignore | Mutable JSONL state and generated analytics are migration inputs/runtime output, not source. Baseline state hashes are recorded separately. |
| Runtime state | `.venv/`, `.pytest_cache/`, `__pycache__/`, `*.egg-info/`, logs, temp paths, local databases | Ignore | Disposable environment, caches, logs, and runtime databases. |
| Credentials/session state | `.env*` except examples, credentials, secrets, keys, cookies, sessions, browser profiles | Ignore and prohibit | No such material is permitted in the governed repository. |
| External research systems | `references/` | Ignore | Vendored first-party repositories retain their own nested Git metadata and are pinned research references, not XOS source. |
| Quarantined system | `AutomataX-main/` | Ignore and prohibit | Dormant browser/session extraction and auto-post/reply/quote/follow paths. Not an adapter candidate; never imported, built, tested, credentialed, or started by governed XOS. |
| External scanner | `/Users/vedantswami/ved-viral-os` | Outside root | Inventory reference only. Its rows are not canonical X records. |
| LinkedIn system | `/Users/vedantswami/Documents/Linkedin-ved` | Outside root | Explicitly out of scope and unmodified. |

The tracked allowlist is enforced by repository review, `.gitignore`, the quarantine boundary tests, and the P00 credential scanner.
