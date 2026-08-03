from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from .dystopia import sync_cycle
from .engine import XContentEngine


DEFAULT_STATE = Path("data/state")


def load_json(path: str) -> dict[str, Any]:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def dump(value: Any) -> None:
    print(json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True))


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="xos", description="Evidence-bound X content learning loop")
    root.add_argument("--state", default=str(DEFAULT_STATE), help="Append-only state directory")
    root.add_argument(
        "--environment",
        choices=("demo", "real"),
        default="demo",
        help="Immutable lineage partition for all reads and writes",
    )
    commands = root.add_subparsers(dest="command", required=True)
    commands.add_parser("init")
    add_source = commands.add_parser("add-source")
    add_source.add_argument("json_file")
    create = commands.add_parser("create-experiment")
    create.add_argument("source_id")
    create.add_argument("--variable", required=True)
    create.add_argument("--hypothesis", required=True)
    champion = commands.add_parser("select-champion")
    champion.add_argument("experiment_id")
    champion.add_argument("route_id", choices=("route_1", "route_2", "route_3"))
    approve = commands.add_parser("create-approval")
    approve.add_argument("json_file")
    publish = commands.add_parser("record-publication")
    publish.add_argument("json_file")
    analytics = commands.add_parser("add-analytics")
    analytics.add_argument("json_file")
    review = commands.add_parser("add-review")
    review.add_argument("json_file")
    decide = commands.add_parser("decide")
    decide.add_argument("experiment_id")
    decide.add_argument("--confidence", choices=("unknown", "low", "medium", "high"))
    commands.add_parser("audit")
    commands.add_parser("status")
    sync = commands.add_parser("sync-dystopia")
    sync.add_argument("experiment_id")
    sync.add_argument("--vault", required=True)
    sync.add_argument("--timestamp", required=True, help="Deterministic RFC3339 receipt time")
    return root


def main(argv: list[str] | None = None) -> None:
    args = parser().parse_args(argv)
    engine = XContentEngine(args.state, args.environment)
    if args.command == "init":
        engine.initialize()
        dump({"ok": True, "state": str(Path(args.state).resolve())})
    elif args.command == "add-source":
        dump(engine.add_source(load_json(args.json_file)))
    elif args.command == "create-experiment":
        dump(engine.create_experiment(args.source_id, args.variable, args.hypothesis))
    elif args.command == "select-champion":
        dump(engine.select_champion(args.experiment_id, args.route_id))
    elif args.command == "create-approval":
        dump(engine.create_approval(load_json(args.json_file)))
    elif args.command == "record-publication":
        dump(engine.record_publication(load_json(args.json_file)))
    elif args.command == "add-analytics":
        dump(engine.add_analytics(load_json(args.json_file)))
    elif args.command == "add-review":
        dump(engine.add_outcome_review(load_json(args.json_file)))
    elif args.command == "decide":
        dump(engine.create_decision(args.experiment_id, requested_confidence=args.confidence))
    elif args.command == "audit":
        result = engine.audit()
        dump(result)
        if not result["ok"]:
            raise SystemExit(1)
    elif args.command == "status":
        dump(engine.status())
    elif args.command == "sync-dystopia":
        dump(sync_cycle(engine, args.experiment_id, args.vault, args.timestamp))


if __name__ == "__main__":
    main()
