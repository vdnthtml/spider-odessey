from __future__ import annotations

import subprocess


PROHIBITED_PROCESS_MARKERS = (
    "AutomataX-main",
    "ws_server.py",
    "metric_scraper.py",
    "run_session.py",
    "start_agent.py",
)


def main() -> int:
    output = subprocess.check_output(["ps", "-axo", "pid=,command="], text=True)
    active = []
    for line in output.splitlines():
        command = line.strip()
        if "verify_runtime_dormancy.py" in command:
            continue
        if any(marker in command for marker in PROHIBITED_PROCESS_MARKERS):
            active.append(command)
    print({"quarantined_processes_active": active, "dormant": not active})
    return 1 if active else 0


if __name__ == "__main__":
    raise SystemExit(main())
