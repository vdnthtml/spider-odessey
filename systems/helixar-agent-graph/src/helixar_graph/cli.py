from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from .benchmark import run_comparison
from .profiles import load_profile
from .projection import dystopia_receipt
from .runtime import GraphRuntime


def json_object(value: str) -> dict[str, Any]:
    candidate = Path(value)
    if candidate.exists():
        payload = json.loads(candidate.read_text(encoding="utf-8"))
    else:
        payload = json.loads(value)
    if not isinstance(payload, dict):
        raise argparse.ArgumentTypeError("value must be a JSON object or JSON file")
    return payload


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="hgraph")
    root.add_argument("--profile", required=True)
    root.add_argument("--db-root", default=".hgraph")
    commands = root.add_subparsers(dest="command", required=True)

    commands.add_parser("inspect")
    start = commands.add_parser("start")
    start.add_argument("--run-id", required=True)
    start.add_argument("--goal", required=True)
    start.add_argument("--input", type=json_object, required=True)

    resume = commands.add_parser("resume")
    resume.add_argument("--run-id", required=True)
    resume.add_argument("--value", type=json_object, required=True)

    history = commands.add_parser("history")
    history.add_argument("--run-id", required=True)
    commands.add_parser("lessons")
    receipt = commands.add_parser("receipt")
    receipt.add_argument("--run-id", required=True)
    receipt.add_argument("--output")
    benchmark = commands.add_parser("benchmark")
    benchmark.add_argument("--iterations", type=int, default=20)
    benchmark.add_argument("--output", required=True)
    return root


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    profile = load_profile(args.profile)
    if args.command == "benchmark":
        output = Path(args.output).expanduser().resolve()
        output.parent.mkdir(parents=True, exist_ok=True)
        result = run_comparison(
            args.profile,
            Path(args.db_root) / "benchmark-artifacts",
            iterations=args.iterations,
        )
        rendered = json.dumps(result, indent=2, sort_keys=True, ensure_ascii=False)
        output.write_text(rendered + "\n", encoding="utf-8")
        print(
            json.dumps(
                {"output": str(output), "bytes": len(rendered.encode("utf-8"))},
                indent=2,
                sort_keys=True,
            )
        )
        return 0
    with GraphRuntime(profile, args.db_root) as runtime:
        if args.command == "inspect":
            result = runtime.topology()
        elif args.command == "start":
            result = runtime.start(run_id=args.run_id, goal=args.goal, inputs=args.input)
        elif args.command == "resume":
            result = runtime.resume(args.run_id, args.value)
        elif args.command == "history":
            result = runtime.ledger.events(args.run_id)
        elif args.command == "lessons":
            result = runtime.ledger.lessons(profile.system)
        elif args.command == "receipt":
            rendered = dystopia_receipt(
                args.run_id, runtime.ledger, runtime.snapshot(args.run_id)
            )
            if args.output:
                output = Path(args.output).expanduser().resolve()
                output.parent.mkdir(parents=True, exist_ok=True)
                output.write_text(rendered, encoding="utf-8")
                result = {"output": str(output), "bytes": len(rendered.encode("utf-8"))}
            else:
                result = {"markdown": rendered}
        else:
            raise AssertionError(args.command)
    print(json.dumps(result, indent=2, sort_keys=True, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
