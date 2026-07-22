# Persona Memory Isolation Workflow

Ved Viral OS now supports three isolated creator/persona banks:

1. `ved` — active, uses existing Ved dogma.
2. `anish` — onboarding required, empty isolated bank.
3. `jay` — onboarding required, empty isolated bank.

## Rule
Do not carry data across personas unless a persona profile explicitly allows it. For Anish and Jay, the default is hard isolation: no Ved dogma, no Ved phrases, no Ved stories, no Ved metrics, no Ved endpoints, no Ved approval assumptions.

## Persona bank files
Each persona owns:

- `personas/<id>/persona.json` — registry and readiness status.
- `personas/<id>/values.md` — values, beliefs, anti-values, personal proof.
- `personas/<id>/content_dogma.md` — voice/dogma; empty for Anish/Jay until provided.
- `personas/<id>/accounts.json` — handles/account references only, no secrets.
- `personas/<id>/endpoints.json` — data source/API/export references only, no secrets.
- `personas/<id>/metrics.json` — KPIs and analytics mappings.
- `personas/<id>/constraints.md` — risk and approval boundaries.

Persona-scoped runtime data goes to:

`data/personas/<id>/<kind>/<YYYY-MM-DD>/...`

Legacy `data/<kind>/<YYYY-MM-DD>/...` remains Ved-compatible for existing cron/tests.

## Activation checklist for Anish/Jay
Before setting `can_generate_content: true`:

1. Add real voice samples or transcript exports.
2. Fill values, anti-values, and content dogma.
3. Add platform accounts and approval owner.
4. Add metric sources/KPIs.
5. Add endpoints/data sources.
6. Add constraints/risk boundaries.
7. Run the persona validator or at least `python3 -m json.tool personas/<id>/persona.json`.

## Commands

Legacy Ved run:

```bash
python3 scripts/daily_public_signal_scan.py --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py
python3 scripts/generate_platform_packages.py
python3 scripts/build_daily_approval_queue.py
```

Persona-scoped Ved run:

```bash
python3 scripts/daily_public_signal_scan.py --persona ved --limit-per-source 8 --top 20
python3 scripts/score_trend_diffusion.py --persona ved
python3 scripts/generate_platform_packages.py --persona ved
python3 scripts/build_daily_approval_queue.py --persona ved
```

Anish/Jay currently block generation until onboarding files are populated:

```bash
python3 scripts/score_trend_diffusion.py --persona anish
python3 scripts/generate_platform_packages.py --persona jay
```

Expected result today: onboarding-required error, not Ved-style generated content.
