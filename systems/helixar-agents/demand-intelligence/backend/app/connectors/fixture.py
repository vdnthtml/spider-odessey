"""The only connector implementation in the MVP: deterministic in-memory fixtures."""

from __future__ import annotations

from typing import Protocol

from app.fixtures import SCENARIOS, FixtureScenario


class FixturePort(Protocol):
    def load(self, fixture_id: str) -> FixtureScenario: ...

    def load_pack(self) -> list[FixtureScenario]: ...


class FixtureConnector:
    """Reads package-owned synthetic objects only; never performs network or file I/O."""

    def load(self, fixture_id: str) -> FixtureScenario:
        try:
            return SCENARIOS[fixture_id].model_copy(deep=True)
        except KeyError as error:
            raise ValueError(f"unknown fixture: {fixture_id}") from error

    def load_pack(self) -> list[FixtureScenario]:
        return [self.load(fixture_id) for fixture_id in sorted(SCENARIOS)]
