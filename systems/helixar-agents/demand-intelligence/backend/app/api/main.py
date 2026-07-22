"""Compatibility entry point for the v1 API application factory."""

from app.main import create_app

__all__ = ["create_app"]
