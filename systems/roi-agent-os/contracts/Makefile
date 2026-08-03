PYTHON := .venv/bin/python
RUFF := .venv/bin/ruff
MYPY := .venv/bin/mypy
PYTHONPATH := python

.PHONY: sync generate test lint typecheck syntax checksums check

sync:
	uv sync --all-groups

generate:
	PYTHONPATH=$(PYTHONPATH) $(PYTHON) -m roi_contracts.generator

test:
	PYTHONPATH=$(PYTHONPATH) $(PYTHON) -m unittest discover -s tests -v

lint:
	$(RUFF) check --config pyproject.toml python scripts tests
	$(RUFF) format --check --config pyproject.toml python scripts tests

typecheck:
	$(MYPY) --config-file pyproject.toml

syntax:
	$(PYTHON) -m compileall -q python scripts tests
	$(PYTHON) -m tabnanny python scripts tests

checksums:
	cd fixtures && shasum -a 256 -c fixture-manifest.v1.sha256
	shasum -a 256 -c contract-manifest.v1.sha256

check: lint typecheck syntax test checksums
	PYTHONPATH=$(PYTHONPATH) $(PYTHON) -m roi_contracts.generator --check
