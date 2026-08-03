PYTHON ?= python3
DYSTOPIA_CSV ?= /Users/vedantswami/Projects/Dystopia/Dystopia/05_Data/ROI Agent Production Architecture/Hermes Work Packet Matrix - 2026-07-30.csv
API_DIR := apps/api
UI_DIR := apps/operator-ui
API_PYTHON := $(API_DIR)/.venv/bin/python

.PHONY: generate-work-cards validate test syntax check demo-setup demo-reset demo-unit demo-browser demo-test demo

generate-work-cards:
	$(PYTHON) scripts/generate_work_cards.py --source "$(DYSTOPIA_CSV)"

validate:
	$(PYTHON) scripts/validate_bootstrap.py

test:
	$(PYTHON) -m unittest discover -s tests -v

syntax:
	$(PYTHON) -m compileall -q scripts tests
	$(PYTHON) -m tabnanny scripts tests

check: validate test syntax

demo-setup:
	@test -x $(API_PYTHON) || (env -u PYTHONPATH /opt/homebrew/bin/python3.11 -m venv $(API_DIR)/.venv && env -u PYTHONPATH $(API_DIR)/.venv/bin/python -m pip install --upgrade pip && env -u PYTHONPATH $(API_DIR)/.venv/bin/pip install -r $(API_DIR)/requirements.lock && env -u PYTHONPATH $(API_DIR)/.venv/bin/pip install --no-deps -e $(API_DIR))
	@test -d $(UI_DIR)/node_modules || (cd $(UI_DIR) && npm ci --ignore-scripts)

demo-reset: demo-setup
	./scripts/reset_rapid_demo.sh

demo-unit: demo-setup
	env -u PYTHONPATH $(API_PYTHON) -m pytest $(API_DIR)/tests -q
	cd $(UI_DIR) && npm test
	cd $(UI_DIR) && npm run build -- --emptyOutDir
	npm --prefix $(UI_DIR) audit --audit-level=low
	$(PYTHON) scripts/validate_bootstrap.py
	$(PYTHON) -m unittest discover -s tests -v

demo-browser: demo-setup
	cd $(UI_DIR) && PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright install chromium
	cd $(UI_DIR) && PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npm run e2e

demo-test: demo-unit demo-browser

demo: demo-setup
	./scripts/run_rapid_demo.sh
