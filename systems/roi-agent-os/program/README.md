# Program control

- `work-cards.json` is generated deterministically from the approved Dystopia CSV.
- `ownership.json` maps shared areas and all ten domain paths to card owners.
- `environment-modes.json` is the current exact mode authority. Under H0, only `FIXTURE -> FIXTURE` is authorized; all progression requires a new exact decision.

Do not hand-edit `work-cards.json`; update the Dystopia source only through its owner, then regenerate and revalidate.
