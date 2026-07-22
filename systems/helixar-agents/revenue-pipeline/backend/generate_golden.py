import json
from pathlib import Path
from app.domain import FIXTURE_OUTCOMES, evaluate_fixture

root = Path("fixtures/revenue_pipeline/golden")
root.mkdir(parents=True, exist_ok=True)
for fixture_id in FIXTURE_OUTCOMES:
    (root / f"{fixture_id}.json").write_text(
        json.dumps(evaluate_fixture(fixture_id), indent=2) + "\n"
    )
