SHELL := /bin/bash
export NO_AUTO_POSTING=true
export ALLOW_NETWORK=false
export ALLOW_EXTERNAL_WRITES=false

.PHONY: setup test check backend frontend demo security e2e
setup:
	python3 -m venv .venv
	.venv/bin/pip install -e '.[dev]'
	cd frontend && npm install

test:
	.venv/bin/pytest -q
	cd frontend && npm test

check: test
	.venv/bin/ruff check backend scripts
	.venv/bin/mypy backend/app
	cd frontend && npm run build && npm run lint
	$(MAKE) security
	$(MAKE) e2e

security:
	.venv/bin/python scripts/security_scan.py

e2e:
	cd frontend && npm run e2e

backend:
	.venv/bin/uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
frontend:
	cd frontend && npm run dev

demo:
	$(MAKE) e2e
	@echo "Fixture demo completed; screenshot: artifacts/content-command-center.png"
