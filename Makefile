PYTHON ?= python3

.PHONY: help verify setup-linkedin test-linkedin run-linkedin setup-x test-x setup-agent-graph test-agent-graph inspect-agent-graph setup-roi test-roi run-roi

help:
	@printf '%s\n' \
	  'Spider Odessey commands:' \
	  '  make verify              Parse/compile/scan every tracked source file' \
	  '  make setup-linkedin      Install the LinkedIn UI dependencies' \
	  '  make test-linkedin       Run LinkedIn unit, factory, security, build, and browser tests' \
	  '  make run-linkedin        Start the local LinkedIn control room' \
	  '  make setup-x             Create the X OS virtual environment' \
	  '  make test-x              Run the X OS test suite' \
	  '  make setup-agent-graph   Create the bounded graph runtime environment' \
	  '  make test-agent-graph    Run graph runtime tests' \
	  '  make inspect-agent-graph Print the LinkedIn graph topology' \
	  '  make setup-roi           Install the fixture-only Revenue Leak demo' \
	  '  make test-roi            Run its API, UI, browser, audit, and bootstrap gates' \
	  '  make run-roi             Start the fixture-only Revenue Leak demo on localhost'

verify:
	$(PYTHON) scripts/verify_monorepo.py

setup-linkedin:
	npm --prefix systems/linkedin ci

test-linkedin:
	npm --prefix systems/linkedin run test:all

run-linkedin:
	npm --prefix systems/linkedin run dev

setup-x:
	$(PYTHON) -m venv systems/x/.venv
	systems/x/.venv/bin/pip install -e 'systems/x[dev]'

test-x:
	systems/x/.venv/bin/pytest -q systems/x/tests

setup-agent-graph:
	$(PYTHON) -m venv systems/helixar-agent-graph/.venv
	systems/helixar-agent-graph/.venv/bin/pip install -e 'systems/helixar-agent-graph[test]'

test-agent-graph:
	systems/helixar-agent-graph/.venv/bin/pytest -q systems/helixar-agent-graph/tests
	@cd systems/helixar-agent-graph && .venv/bin/pip check

inspect-agent-graph:
	cd systems/helixar-agent-graph && .venv/bin/hgraph --profile profiles/linkedin.json --db-root .hgraph inspect

setup-roi:
	$(MAKE) -C systems/roi-agent-os demo-setup

test-roi:
	$(MAKE) -C systems/roi-agent-os demo-test

run-roi:
	$(MAKE) -C systems/roi-agent-os demo
