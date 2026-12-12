# ONE VERB PER TASK (T1193, owner 2026-11-26: "A Makefile (Recommended)"). Every verb wraps a command the repo already
# has: nothing here is a second copy of a script's work, and nothing moved. `make` (or `make help`) lists them, read
# from the `## ` comments below, so the list cannot drift from the verbs. scripts/README.md says what each one calls;
# pipeline/tests/test_makefile.py checks every verb resolves and is listed.
#
#   make test-py ARGS="pipeline/tests/test_x.py -k foo"     a part, in one process (ARGS: pytest's own arguments)
#   make test-app ARGS="packages/core/src/x.test.ts"         a part of the app suite (paths from app/)
#
# A verb whose prerequisite is missing (no .venv, no node_modules, not macOS for scripts/heavy.sh) stops, naming the
# fix. Production has no verb that runs: `make prod` only prints the owner's command (AGENTS A7).

.DEFAULT_GOAL := help
.PHONY: help setup lane lanes sync pr why-red clean doctor note phone-shot web-preview fetch-data test test-py test-app check test-all build build-first app review pins release prod rc fixed-in pr-build rollback-data

#: the pipeline's Python, named as scripts/test-env.sh names it: $PIPELINE_PY, else the checkout's .venv
PY ?= $(or $(PIPELINE_PY),.venv/bin/python)
#: the machine (scripts/heavy.sh is macOS-only); the app's install (its pnpm workspace)
UNAME ?= $(shell uname -s)
APP_MODULES ?= app/node_modules
HEAVY := bash scripts/heavy.sh
ARGS ?=

need_py = command -v "$(PY)" >/dev/null 2>&1 || { echo "make $@: no Python '$(PY)': run 'make setup' (it makes .venv), or set PIPELINE_PY" >&2; exit 1; }
need_node = test -d "$(APP_MODULES)" || { echo "make $@: no $(APP_MODULES): run 'make setup' (pnpm -C app install --frozen-lockfile)" >&2; exit 1; }
# $(call need_mac,<the same command without heavy.sh>)
need_mac = test "$(UNAME)" = Darwin || { echo "make $@: scripts/heavy.sh is macOS-only (memory_pressure); on $(UNAME) run instead, one heavy job at a time: $(1)" >&2; exit 1; }

help: ## this list: every verb and what it runs (from this file's ## comments)
	@echo "make <verb>   (Makefile; scripts/README.md says what each calls)"
	@awk '/^[a-z][a-z-]*:[^=]*## / {split($$0, t, ":"); printf "  %-12s %s\n", t[1], substr($$0, index($$0, "## ") + 3)}' \
	  $(firstword $(MAKEFILE_LIST))

setup: ## once per clone or worktree: hooks, .venv (linked in a worktree), keystore, pnpm install, prunes merged worktrees (front-door.sh)
	@bash scripts/front-door.sh setup

lane: ## a worktree to work in: make lane NAME=<what> TICKET=Tnnn (from origin/main, set up, capped at 20)
	@bash scripts/front-door.sh lane "$(NAME)" "$(TICKET)"

lanes: ## every open lane (worktree or PR), its files, and the files two lanes both change
	@bash scripts/front-door.sh lanes

sync: ## stay current: fetch, rebase on origin/main, regenerate, then make check on what changed
	@bash scripts/front-door.sh sync

pr: ## push, open the PR, run the gate, arm the merge queue (BASE=release/x.y for a release branch)
	@bash scripts/front-door.sh pr "$(BASE)"

why-red: ## why a PR is red: make why-red PR=<n> (failing job, step, the lines that say why, the local command)
	@bash scripts/front-door.sh why-red "$(PR)"

clean: ## remove merged clean worktrees and TMPDIR leftovers over 24 h (DRY=1 lists, removes nothing)
	@DRY="$(DRY)" bash scripts/front-door.sh clean

doctor: ## disk, TMPDIR, worktrees, memory: warns, changes nothing
	@bash scripts/front-door.sh doctor

note: ## a restart page to the notes branch, no PR: make note NAME=<chat> FILE=<page> (LIST=1 names them)
	@node app/tools/ledger.mjs --note $(if $(LIST),--list,"$(NAME)" $(if $(FILE),"$(FILE)"))
# lane D's scripts (T1493 step 4); a tree without them says so instead of failing oddly
phone-shot: ## the PR's phone look on the testbed emulator: make phone-shot PR=<n> [ARGS="--full|--js-only --no-comment --no-upload --out DIR"]
	@test -f app/tools/testbed/phone-shot.sh || { echo "make phone-shot: app/tools/testbed/phone-shot.sh is not on this tree yet (lane D, PR #738): merge origin/main once it lands" >&2; exit 1; }
	bash app/tools/testbed/phone-shot.sh $(if $(PR),--pr $(PR)) $(ARGS)
	@echo "next: the shots are linked on the PR (make pr if it is not open yet); PHONE_SHOT_SLOT=b make phone-shot for the second emulator"

web-preview: ## a web preview of the PR for UI changes: make web-preview PR=<n> [ARGS=--export-only]
	@test -n "$(PR)" || { echo "make web-preview: PR=<number> is required" >&2; exit 2; }
	@test -f app/tools/testbed/web-preview.sh || { echo "make web-preview: app/tools/testbed/web-preview.sh is not on this tree yet (lane D, PR #738): merge origin/main once it lands" >&2; exit 1; }
	bash app/tools/testbed/web-preview.sh "$(PR)" $(ARGS)
	@echo "next: the preview link is on the PR; make why-red PR=$(PR) if CI is red"

fetch-data: ## the pinned inputs the live release was built from: about 16 GB, resumable (bootstrap.sh)
	@command -v "$${PYTHON:-python3.13}" >/dev/null 2>&1 || test -x .venv/bin/python || { echo "make fetch-data: no Python: run 'make setup' first" >&2; exit 1; }
	bash scripts/bootstrap.sh

test: _no-args test-py test-app ## the whole no-data tier, as CI: the pipeline suite in chunks (~14 min) then the app's vitest (~5 min)

_no-args:
	@test -z "$(strip $(ARGS))" || { echo "make test takes no ARGS: make test-py ARGS=\"...\" or make test-app ARGS=\"...\"" >&2; exit 2; }

test-py: ## the pipeline tests, CI's no-data tier: all in chunks via heavy.sh, or ARGS="<file> -k <expr>" (a folder in one process can pass 100 GB: make test)
	@$(need_py)
ifeq ($(strip $(ARGS)),)
	@$(call need_mac,bash scripts/pytest-chunked.sh -- -q)
	PIPELINE_PY="$(PY)" $(HEAVY) tests 30 -- bash scripts/pytest-chunked.sh -- -q
else
	$(PY) -m pytest -q $(ARGS)
endif

test-app: ## the app's vitest suite: all via heavy.sh, or ARGS="<path from app/>"
	@$(need_node)
ifeq ($(strip $(ARGS)),)
	@$(call need_mac,pnpm -C app exec vitest run)
	$(HEAVY) app-suite 30 -- pnpm -C app exec vitest run
else
	pnpm -C app exec vitest run $(ARGS)
endif

check: ## what a PR's required checks ask, for this tree (scripts/before_push.py; ARGS="--changed" or "--no-tier")
	@$(need_py)
	@$(need_node)
ifeq ($(findstring --no-tier,$(ARGS)),)
	@$(call need_mac,$(PY) scripts/before_push.py --no-tier)
endif
	$(PY) scripts/before_push.py $(ARGS)
	@echo "next: make pr   (push, open the PR, gate, merge queue)"

test-all: ## Tier 2, before a merge: the app gates strict, the pipeline's data tier and -m slow, the card gate (needs a build)
	@$(need_py)
	@$(need_node)
	@$(call need_mac,./scripts/test-full.sh)
	$(HEAVY) test-full 40 -- ./scripts/test-full.sh

build: ## rebuild what changed (python -m pipeline build via heavy.sh; up to ~1h15 and ~24 GB free memory)
	@$(need_py)
	@$(call need_mac,$(PY) -m pipeline build)
	$(HEAVY) build 50 -- $(PY) -m pipeline build

build-first: ## the first build on a fresh clone, after fetch-data: --atlas --promote (~1h15, ~24 GB free memory)
	@$(need_py)
	@$(call need_mac,$(PY) -m pipeline build --atlas --promote --jobs 2)
	$(HEAVY) first-build 50 -- $(PY) -m pipeline build --atlas --promote --jobs 2

app: ## the app in a browser, http://localhost:39218: tile server + Expo web (scripts/app-dev.sh); Ctrl-C stops both
	@$(need_node)
	bash scripts/app-dev.sh

review: ## the owner's review tool: backend :8787 + Vite :5173 (tools/curation-review/run.sh; Ctrl-C stops both)
	@test -x .venv/bin/uvicorn || { echo "make review: no .venv/bin/uvicorn: run 'make setup'" >&2; exit 1; }
	bash tools/curation-review/run.sh

pins: ## the release pins: list them (kind, value, the tests that read them); RECUT=1 re-cuts them on LATEST
ifeq ($(strip $(RECUT)),)
	@node app/tools/regs-recut/pins.mjs --list
else
	@$(need_py)
	@$(need_node)
	@rel=$$($(PY) -c 'from pipeline.deliver.release.manifest import latest; print(latest("data/release") or "")'); \
	  test -n "$$rel" || { echo "make pins: no release on disk (data/release/LATEST): make build-first" >&2; exit 1; }; \
	  echo "make pins: re-cutting the pins on $$rel"; RELEASE_DIR="$$rel" node app/tools/regs-recut/pins.mjs && \
	  echo "next: git diff -- app/fixtures/golden/release-pins.json pipeline/tests/fixtures/release-pins.json, then commit them"
endif

# The cut's dry run exits 1 when no commit since the last tag bumps the app: said here as one plain line, exit 0.
release: ## a release, by hand: prints the steps of docs/runbooks/release-by-hand.md, then the cut's dry run (network)
	@$(need_py)
	@echo "A release, step by step: docs/runbooks/release-by-hand.md (the flags: docs/runbooks/release.md)"
	@grep '^## Step' docs/runbooks/release-by-hand.md | sed 's/^## /  /'
	@echo "The cut's dry run (fetches origin/main and the v* tags; makes no branch, commit, tag or push):"
	@out=$$($(PY) -m pipeline release --cut --dry-run 2>&1); rc=$$?; printf '%s\n' "$$out"; \
	  since=$$(printf '%s\n' "$$out" | sed -n 's/.*no app release: nothing since \([^ ]*\) bumps.*/\1/p'); \
	  if [ $$rc = 1 ] && [ -n "$$since" ]; then echo "make release: nothing to release since $$since"; exit 0; fi; \
	  exit $$rc

prod: ## production is the owner's: prints his command (AGENTS A7); runs nothing
	@echo "Production is the owner's alone (AGENTS A7): he types CONFIRM_PROD. Nothing here runs it."
	@echo "  the data:     CONFIRM_PROD=<r-id> $(PY) -m pipeline release --prod <r-id>"
	@echo "  every step:   docs/runbooks/release-by-hand.md, Step 7"

# (T1493 § 7.7) the escapes' reasons reach rc.py / pr_build.py through the environment, never a shell line
export NO_ASC_FLOOR UNRECORDED_BUILD

# (T1493 step 8) the release path in order on the Mac (pipeline/rc.py): never the parser, never production (A7)
rc: ## a release candidate to Play internal + TestFlight internal, one build number (DRY=1 rehearses; FROM=<step> BUILD_NUMBER=<n> resumes)
	@$(need_py)
	$(PY) -m pipeline.rc --python "$(PY)" $(if $(DRY),--dry-run) $(if $(FROM),--from $(FROM)) $(if $(BUILD_NUMBER),--build-number $(BUILD_NUMBER))

# (T1493 step 8) tester feedback's "Fixed in" from a release tag (rc does it for an rc tag): make fixed-in TAG=v0.12.0 [DRY=1]
fixed-in: ## set "Fixed in" (+ status) on feedback-log rows whose ticket is DONE at a tag: make fixed-in TAG=v<x.y.z> (DRY=1 prints only)
	@test -n "$(TAG)" || { echo "make fixed-in: TAG=v<x.y.z> is required" >&2; exit 2; }
	@$(need_py)
	$(PY) -m pipeline.feedback_fixed_in --tag "$(TAG)" $(if $(DRY),--dry-run)

# (T1493 § 7.7) a PR's build on the internal tracks (pipeline/pr_build.py): label <x.y.z>-pr<N>.<k>, no tag, no commit
pr-build: ## a PR's build to Play internal + TestFlight internal, no tag: make pr-build PR=<n> (DRY=1; FROM=<step> BUILD_NUMBER=<n>; NO_ASC_FLOOR="<why>")
	@test -n "$(PR)" || { echo "make pr-build: PR=<number> is required" >&2; exit 2; }
	@$(need_py)
	$(PY) -m pipeline.pr_build $(PR) --python "$(PY)" $(if $(DRY),--dry-run) $(if $(FROM),--from $(FROM)) $(if $(BUILD_NUMBER),--build-number $(BUILD_NUMBER))

rollback-data: ## put staging's data back one release (G11 refuses an unreadable one): a dry run; GO=1 does it. Prod: prints the owner's command
	@$(need_py)
	bash deploy/prod/rollback.sh --bucket bc-fishing-regulations-staging $(if $(GO),,--dry-run)
	@echo "production is the owner's (AGENTS A7): CONFIRM_PROD=canifishthis.ca deploy/prod/rollback.sh (same refusal, G11)"
	@echo "not rolled back (only the pointer moves): run timing (runtiming/), the in-season feeds, test/, map-assets/v1"
	@echo "next: node app/tools/smoke-staging.mjs (staging serves the release rolled back to)"
