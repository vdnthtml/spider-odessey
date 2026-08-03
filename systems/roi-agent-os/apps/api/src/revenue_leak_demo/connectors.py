from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, Protocol


class SimulatorOperationDenied(RuntimeError):
    pass


class Connector(Protocol):
    @property
    def name(self) -> str: ...

    def health(self) -> dict[str, Any]: ...
    def read(self, object_ref: dict[str, Any]) -> dict[str, Any]: ...
    def plan(self, proposal: dict[str, Any]) -> dict[str, Any]: ...
    def execute(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]: ...
    def verify(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]: ...


def simulator_health(name: str, capabilities: tuple[str, ...]) -> dict[str, Any]:
    return {
        "name": name,
        "kind": "SIMULATOR",
        "status": "HEALTHY",
        "network": "DISABLED",
        "capabilities": list(capabilities),
    }


@dataclass(frozen=True)
class ReadOnlySimulator:
    name: str
    capabilities: tuple[str, ...]

    def health(self) -> dict[str, Any]:
        return simulator_health(self.name, self.capabilities)

    def read(self, object_ref: dict[str, Any]) -> dict[str, Any]:
        return {"source": f"{self.name} SIMULATOR", "object_ref": object_ref, "network": "DISABLED"}

    def plan(self, proposal: dict[str, Any]) -> dict[str, Any]:
        return {"connector": f"{self.name} SIMULATOR", "proposal": proposal, "executable": False}

    def execute(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        raise SimulatorOperationDenied(f"{self.name} SIMULATOR has no allowed mutation")

    def verify(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        return {
            "provider_request_id": provider_request_id,
            "observed": self.read(proposal.get("target", {})),
            "interface": f"{type(self).__name__}.verify",
        }


class WebflowSimulator(ReadOnlySimulator):
    def __init__(self) -> None:
        super().__init__("Webflow", ("evidence_read",))


class StripeSimulator(ReadOnlySimulator):
    def __init__(self) -> None:
        super().__init__("Stripe", ("health_read_only",))


class HubSpotSimulator:
    """In-process provider boundary with distinct execute and verify operations."""

    name = "HubSpot"
    capabilities = ("contact_read", "owner_assignment", "verify")

    def __init__(
        self,
        read_object: Callable[[str], dict[str, Any]] | None = None,
        write_object: Callable[[str, dict[str, Any]], None] | None = None,
    ) -> None:
        self._read_object = read_object
        self._write_object = write_object

    def health(self) -> dict[str, Any]:
        return simulator_health(self.name, self.capabilities)

    def read(self, object_ref: dict[str, Any]) -> dict[str, Any]:
        if self._read_object is None:
            return {"source": "HubSpot SIMULATOR", "object_ref": object_ref, "network": "DISABLED"}
        return self._read_object(str(object_ref["object_id"]))

    def plan(self, proposal: dict[str, Any]) -> dict[str, Any]:
        return {"connector": "HubSpot SIMULATOR", "proposal": proposal, "executable": proposal.get("operation") == "ASSIGN_OWNER"}

    def execute(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        if self._read_object is None or self._write_object is None:
            raise SimulatorOperationDenied("HubSpot SIMULATOR is not bound to fixture state")
        object_id = str(proposal["target"]["object_id"])
        pre_state = self._read_object(object_id)
        self._write_object(object_id, proposal["after"])
        return {
            "provider_request_id": provider_request_id,
            "pre_state": pre_state,
            "requested_change": proposal["after"],
            "interface": "HubSpotSimulator.execute",
        }

    def verify(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        if self._read_object is None:
            raise SimulatorOperationDenied("HubSpot SIMULATOR is not bound to fixture state")
        object_id = str(proposal["target"]["object_id"])
        post_state = self._read_object(object_id)
        return {
            "provider_request_id": provider_request_id,
            "post_state": post_state,
            "matches_requested_change": post_state == proposal["after"],
            "interface": "HubSpotSimulator.verify",
        }


class SlackSimulator(ReadOnlySimulator):
    def __init__(self) -> None:
        super().__init__("Slack", ("internal_alert",))

    def execute(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        if proposal.get("operation") != "INTERNAL_ESCALATION" or proposal.get("after", {}).get("outward_contact") is not False:
            raise SimulatorOperationDenied("Slack SIMULATOR permits internal escalation only")
        return {
            "provider_request_id": provider_request_id,
            "internal_task": True,
            "slack_simulator_alert": True,
            "outward_contact": False,
            "status": "SIMULATED_INTERNAL_ONLY",
            "interface": "SlackSimulator.execute",
        }

    def verify(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        return {
            "provider_request_id": provider_request_id,
            "internal_only": True,
            "outward_contact": False,
            "interface": "SlackSimulator.verify",
        }


class GoogleCalendarSimulator(ReadOnlySimulator):
    def __init__(self) -> None:
        super().__init__("Google Calendar", ("meeting_outcome",))

    def verify(self, proposal: dict[str, Any], provider_request_id: str) -> dict[str, Any]:
        return {
            "provider_request_id": provider_request_id,
            "metric": "meeting_held",
            "value": True,
            "quality": "FIXTURE_OBSERVED",
            "interface": "GoogleCalendarSimulator.verify",
        }


SIMULATORS: tuple[Connector, ...] = (
    WebflowSimulator(),
    HubSpotSimulator(),
    SlackSimulator(),
    GoogleCalendarSimulator(),
    StripeSimulator(),
)


def connector_health() -> list[dict[str, Any]]:
    return [connector.health() for connector in SIMULATORS]
