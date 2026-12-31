# scripts: dev and CI helpers

Small tools for working in the repo and for CI, run from the repo root. Python ones that CI runs on a bare runner use the
standard library only. Every file in this folder is named below (`pipeline/tests/test_readmes_name_every_tool.py`
fails when one is not).

## Set up
| script | what |
|---|---|
| `bootstrap.sh` | a fresh clone to a machine that can build: tools check, git hooks, `.venv`, JS install, then the pinned source data (`data/source/pins.json`, about 16 GB), then builds and releases the basemap from `protomaps/basemap.pmtiles` (T1383). `--setup-only` stops before the download (the cheap path; `docs/runbooks/fresh-machine.md` section 2) |
| `cloud-session.sh` | the SessionStart hook (`.claude/settings.json`): a no-op on the Mac; in a Claude Code cloud session it unshallows the clone, sets the hooks path, installs what the setup script missed and prints the cloud rules (T1614; `docs/runbooks/cloud-sessions.md`) |
| `worktree-setup.sh` | run inside a new worktree: links the main checkout's `.venv` and feeds run tokens, installs the JS packages, sets the hooks path; refuses in the main checkout (T1112) |
| `regen-merge.sh` | the `merge=regen` git driver for generated files (`make setup` installs it); `--apply` regenerates after a merge, `--check` is CI's step (T1493) |
| `front-door.sh` | what the Makefile lane verbs run: setup, lane, lanes, sync, pr, why-red, clean, doctor; each prints what it did and the next command (T1493) |

## Before a push or a pull request
| script | what |
|---|---|
| `before_push.py` | what the PR's required checks ask, asked here first (`--list`, `--changed`, `--t0`); the pre-push hook runs `--t0` (T1493 step 3: commits, tickets, format, secrets, < 30 s) |
| `secrets_scan.py` | (T1493 step 3) the pre-push hook's scan of the pushed diff's added lines for keys and tokens; never prints a value |
| `gate_proof.py` | the tree `before_pr.sh` passed on, so the old (`CI_OUTAGE`) pre-push hook does not run those tests again |
| `before_pr.sh` | `--enqueue` on an open PR (or `--title "<title>"`): the PR title with its merge suffix, then auto-merge armed at once, no local suite (T1493 step 3; a DIRTY PR is refused); `CI_OUTAGE="<reason>"` runs the two suites first, enqueued on PASS (a docs-only diff runs check-tickets and the docs tests instead, T1281) |
| `related_tests.py` | the tests a change reaches (the hook and the mutation report use it) |
| `mutation_report.py` | the PR mutation report, report only; `mutation-requirements.txt` pins its tools |
| `fast-fail.sh` | the cheap checks that stop a doomed long job in a minute or two (AGENTS 20a) |
| `check-plain-imports.mjs` | (T1339) every relative import of a deploy/ plain-JS file resolves as node would; `fast-fail.sh` runs it |
| `gate_log.py` | (T1493) one JSONL line per gate or CI job (tree, seconds, result, rerun, free disk, $TMPDIR); `slowest` prints a shard's slowest tests |
| `gate_report.py` | (T1493) the weekly table: DORA numbers, CI wall, queue, red-then-green, the Mac's gate hours (`--days 7`) |
| `ci_ok.py` | (T1493) `ci ok`, the one required check: a commit status, green when the four CI workflows are green at the commit (`.github/workflows/ci-ok.yml`) |
| `first_failure.py` | (T1339) the first failing test of a `before_pr.sh` suite log and the line that reruns only it |

## Tests (AGENTS 18)
| script | what |
|---|---|
| `test-env.sh` | the test environment, sourced by the runners below, never run |
| `test-smoke.sh` | Tier 1: the smoke set |
| `test-full.sh` | Tier 2: the full set, through `heavy.sh`, at milestones or before a merge |
| `pytest-chunked.sh` | the pipeline suite in chunks, one process each (one process grows to about 111 GB) |
| `fresh-copy-tests.sh` | HEAD cloned to a temp folder and tested there (the release pre-check runs it) |
| `tests/heavy.test.sh`, `tests/start-workflow.test.sh` | shell tests of `heavy.sh` and `start-workflow.sh`; `fast-fail.sh` runs them |

## Guards CI runs
| script | what |
|---|---|
| `check_data_paths.py` | no hard-coded curated or source data path (pipeline-ci) |
| `check-format-pairs.py` | every format string Python writes that the app or worker reads has one value on both sides |
| `check-goldens-paired.py` | the app's release-backed goldens were cut from the release `LATEST` names |
| `check-changelog.mjs` | the app version has a changelog entry with a bullet |
| `ci-supply-chain.sh` | CI's pinned actionlint + zizmor (`lint`) and gitleaks (`secrets <base> <head>`), each tool checked by sha256 (T1493 step 10) |
| `ci_paths.py` | the branches and CI's areas, typed once (the workflows' `changes` jobs run it) |
| `ci_status.py` | is CI green on a commit: the newest runs of the four required workflows, via `gh` |

## Machine and data
| script | what |
|---|---|
| `heavy.sh` | run ONE memory-heavy job at a time per lane, with a free-memory guard and a load-per-core wait (T1493, HEAVY_MAX_LOAD_PER_CORE); every build goes through it (AGENTS 18, A5). Waiters are served first come, first served (T1225). `--status` shows the lanes and marks a holder past an hour as a long holder: a server that never ends (`expo start`, a dev server) does not belong on a heavy lock |
| `release-gate.sh` | (T1367) the Android release gate: the release APK (R8 on) walks saved-spots, spots, new-screens, explore and crash through `heavy.sh`; prints `release-gate: PASS` or `FAIL` (a FATAL EXCEPTION, an ANR or a recorded app death stops the Play upload); `docs/runbooks/android-release-gate.md` |
| `start-workflow.sh` | start a GitHub workflow and print its run id (never a schedule) |
| `hydat-fetch.sh` | one HYDAT release, downloaded resumably and checked, then extracted |
| `update-hydat.sh` | the owner's one command when the feed says a newer HYDAT is out |
| `dev-build.sh` | the gauge roster and feed for the dev app, in dependency order |
| `trout-refresh.sh` | the trout fixture refresh chain, one command |
| `rename_handoff.py` | one-off (ran for T1081): the `handoff/PLAN/` to `docs/` and `tickets/` rename |

What each `make` verb (the root `Makefile`) calls; `make help` prints the list:

| verb | calls |
|---|---|
| `setup` / `fetch-data` | `front-door.sh setup` (main: `bootstrap.sh --setup-only`; a worktree: `worktree-setup.sh`) / `bootstrap.sh` (the 16 GB of pins) |
| `lane` `lanes` `sync` `pr` `why-red` `clean` `doctor` | `front-door.sh <verb>` (T1493 step 5; `pr` ends in `before_pr.sh --enqueue`); `rc` runs `python -m pipeline.rc` (T1493 step 8: release, one build number, the release gate + Play + TestFlight internal side by side, GitHub's site deploy); `pr-build PR=<n>` runs `python -m pipeline.pr_build` (T1493 § 7.7: one PR's build on Play + TestFlight internal, label `<x.y.z>-pr<N>.<k>`, no tag); `rollback-data` a dry run unless `GO=1` |
| `note` | `ledger.mjs --note` (a restart page to the `notes` branch, no PR); `ledger.mjs --claim-ref` claims a ticket number as `refs/claim/Tnnn`; `regen-merge.sh` is the `merge=regen` driver (installed by `make setup`) |
| `test` = `test-py` + `test-app` | `heavy.sh` + `pytest-chunked.sh -- -q` / `heavy.sh` + `pnpm -C app exec vitest run`; with `ARGS`, pytest / vitest on them |
| `check` / `test-all` | `before_push.py $ARGS` / `heavy.sh` + `test-full.sh` |
| `build` / `build-first` | `heavy.sh` + `python -m pipeline build` / the same with `--atlas --promote --jobs 2` |
| `app` / `review` | `app-dev.sh` (`pnpm -C app tiles` beside `dev:web`; refuses a taken port, one stopping stops both) / `tools/curation-review/run.sh` |
| `release` / `prod` | prints `docs/runbooks/release-by-hand.md`'s steps, then `python -m pipeline release --cut --dry-run` / prints only |

Tests: `pipeline/tests/test_before_push.py`, `test_ci_paths.py`, `test_workflow_pins.py` and the other `test_*` named for a script.
Naming: shell for process orchestration, Python for logic that needs tests; there is a second home for scripts in `deploy/`
(uploads and builds) and a third in `pipeline/tools/` (audits and emitters).
