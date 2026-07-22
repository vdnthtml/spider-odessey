from __future__ import annotations

import socket
import threading
from typing import Any

_INSTALLED = False
_BLOCKED_ATTEMPTS = 0
_LOCK = threading.Lock()


def _denied(*args: Any, **kwargs: Any) -> None:
    del args, kwargs
    global _BLOCKED_ATTEMPTS
    with _LOCK:
        _BLOCKED_ATTEMPTS += 1
    raise RuntimeError("network disabled in fixture mode")


def install_network_guard() -> None:
    global _INSTALLED
    with _LOCK:
        if not _INSTALLED:
            socket.create_connection = _denied  # type: ignore[assignment]
            socket.socket.connect = _denied  # type: ignore[method-assign]
            socket.socket.connect_ex = _denied  # type: ignore[assignment]
            _INSTALLED = True


def guard_status() -> dict[str, int | str | bool]:
    with _LOCK:
        return {
            "policy": "deny",
            "installed": _INSTALLED,
            "blocked_attempts": _BLOCKED_ATTEMPTS,
            "allowed_attempts": 0,
        }
