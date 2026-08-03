"""Helixar ROI Agent OS shared contract language models."""

from .models import (
    MODEL_CLASSES,
    PYDANTIC_MODEL_CLASSES,
    ConnectorCapabilityManifest,
    EventEnvelope,
    ModuleManifest,
)

CONTRACT_VERSION = "1.0.0"
CONTRACT_TAG = "contracts-v1.0.0-rc1"

__all__ = [
    "CONTRACT_TAG",
    "CONTRACT_VERSION",
    "ConnectorCapabilityManifest",
    "EventEnvelope",
    "MODEL_CLASSES",
    "ModuleManifest",
    "PYDANTIC_MODEL_CLASSES",
]
