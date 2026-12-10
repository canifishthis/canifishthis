# T1041 — what was built for 0.9.0 and the review lows (moved verbatim from the ticket, T1493 budgets)

## Built (0.9.0)
1. **Pre-push: the tests the change reaches** (`scripts/related_tests.py`, `scripts/before_push.py --changed`).
   - App: the tree scanners step becomes `vitest related --run <changed app code> <tree scanners>`. vitest's own
     import graph crosses packages, so a core change runs every package's tests that import it. For any core file that
     is ~550 of ~570 files (core's index re-exports it), ~2 min here: the honest answer, not capped. A changed
     non-code app file (fixture, .gz) and a deleted one are named in the step's note (no graph to follow).
   - Pipeline: the test files that import a changed module **directly** (absolute, `from`, relative imports; AST),
     the changed tests, and for a changed non-Python file under pipeline/ the modules whose source names it. Chosen
     over the transitive closure, which is ~400 of ~550 files for one leaf module (through the package `__init__`s:
     the whole tier). Capped at 25 files (salmon.py's 27 direct importers take 71 s here, common/curated.py's 50 take
     111 s); past the cap the rest are named as left to `before_pr.sh` / the PR. A conftest or a deletion is said, not
     followed. Run as CI runs them: its marker expression, in chunks (`pytest-chunked.sh --only`).
   - The hook's steps now run in **two lanes at once** (Python: the pipeline's; node: the rest), each step's output
     held and printed whole when it ends; `--serial` runs them one after another.
   - Proof it would have caught both: `test_a_core_change_runs_the_tests_of_every_package_that_imports_it`,
     `test_a_pipeline_change_runs_the_tests_that_import_it_as_ci_does`,
     `test_on_this_repo_decided_reaches_the_test_that_failed_on_67`, each proved by mutation; and live, on #63's red
     head (below).
2. **Pre-PR: `scripts/before_pr.sh`**: the whole app vitest suite and the pipeline no-data tier, both through heavy.sh,
   at once (the tier on HEAVY_LOCK, the app on lane 2), one verdict line with both exit codes:
   `before-pr: PASS|FAIL (app suite rc=<n>, pipeline tier rc=<n>, <s> s)`. Documented in AGENTS.md W47 beside the
   push rules. Test: `test_before_pr.py` (stand-in suites; the verdict proved by mutation).
3. **Mutation report**: `.github/workflows/mutation.yml` + `scripts/mutation_report.py`, on every pull request, not
   a required check, `continue-on-error`, the script exits 0 once started (a broken tool is said in the summary and as
   a warning). Only the PR's added lines (`git diff -U0 base...head`):
   - Python: mutmut 2.5.1 `--use-patch-file` (exactly the patch's lines; 3.x mutates whole functions in a copied
     tree), one file at a time against the tests that import it directly (`-x`, CI's markers). Pinned:
     `scripts/mutation-requirements.txt` (every version exact, with constraints.txt).
   - TypeScript: Stryker 10.1.1 (+ vitest-runner 10.1.1, installed on the runner only, the lockfile untouched)
     `--mutate <file>:<from>-<to>` per changed range, in place, against the file's sibling tests and the PR's changed
     app tests through a vitest config that includes only those (each in the project whose globs take it).
   - A changed file with no such test is listed as having none (every mutant would live), not run.
   - Bounds: each part `--budget 900` s (process group stopped at it) under `timeout-minutes: 25`; at most 400 changed
     lines a part, the rest named.
4. **Merge queue ready**: `merge_group:` on the four required workflows (app, docs, feeds worker, pipeline). Their
   `changes` jobs filter a merge group as its pull requests were (`scripts/ci_paths.py` `FILTERED`, the changes action
   reads `merge_group.base_sha` / `head_sha`), so `docs ok` / `app ok` / `feeds worker ok` / `pipeline ok` report on the
   group, never pending; docs-ci's `commits` job stays pull-request only (skipped = a pass). No event is sent until a
   ruleset turns a queue on: nothing changes now. The ruleset and the repo settings are untouched.

5. **The whole app suite no longer exits 1 with every test passed under load** (coordinator 2026-11-23: L21, L22 and
   L23 saw "[vitest-worker]: Timeout calling onTaskUpdate", 8386 passed / 0 failed / exit 1, twice; it would make
   `before_pr.sh` cry wolf). Cause: vitest's worker -> main RPC has a fixed 60 s timeout (birpc's default; vitest 3.2.7
   exposes no setting for it). With the local default of cores - 1 = 17 workers beside other lanes' jobs, the load
   average reached 60-130 on 18 cores; a worker's call went unanswered (or its own blocked loop saw the timer first) for
   60 s, an unhandled error, exit 1. CI had the same on 4 vCPUs and was fixed with `maxWorkers: 2` (2026-11-18).
   Fix: `app/vitest.config.ts` `maxWorkers` = half the cores on a laptop (9 here), CI's 2 unchanged. Nothing is
   hidden: no `dangerouslyIgnoreUnhandledErrors`, no timeout raised. Proof (16 CPU hogs beside the full suite, through
   heavy.sh): old config (17 workers, load 62) -> 1 failed (palette.render.test.tsx timed out at 5 s) + the
   onTaskUpdate error, rc 1, 211 s; new config (9 workers, load 131) -> 795 files passed, no error, 281 s. One run
   each. A real failing test still exits 1, and so does a passing test that leaves an unhandled rejection
   (both checked with throwaway test files). Pinned by `test_the_app_suite_takes_half_the_cores_on_a_laptop`.

6. **The push connection: what actually kills a long hook** (found on this PR's second push, a merge of main: the hook
   passed in 370 s under load, then git died silently, "command terminated abnormally", nothing pushed). Measured with
   a pre-push hook that only sleeps 420 s, on `git push --dry-run` (no ref written), twice at once: plain ssh ->
   "Connection to github.com closed by remote host", rc 141 (SIGPIPE: the 2026-11-22 death); with
   `ssh -o ServerAliveInterval=15 -o ServerAliveCountMax=8` -> the push went through. GitHub drops the idle ssh
   session; a keepalive holds it. This clone's `core.sshCommand` is `ssh -i ~/.ssh/id_ed25519_personal` and ssh's
   settings for `github.com-personal` have `serveraliveinterval 0`. Built: the hook passes its push URL
   (`--remote-url "$2"`) and WARNS (never fails) when neither git's ssh command nor ssh's settings for that host keep
   the connection alive, printing the one-line fix; `before_push.py --hook` prints it too. Setting it is the owner's
   (his clone's config): old owner to-do. Until then a lane pushes with
   `GIT_SSH_COMMAND="ssh -i ~/.ssh/id_ed25519_personal -o ServerAliveInterval=15 -o ServerAliveCountMax=8" git push`
   (no config changed; this PR's third push did so: 193 s hook, pushed).
   Also: related tests and scripts. A changed scripts/*.py or *.sh (loaded by path or run, never imported) reaches the
   test files that name it, in the hook and in the mutation report (which now mutates scripts/*.py too).

7. **The render-lock mutation test hung on a runner** (coordinator 2026-11-23: #73's CI run 45300843329 failed only
   on `test_review_screen.py::test_the_render_lock_is_pinned_by_mutation`, its child at the 600 s timeout). Unlocked
   pdfium from 8 threads can deadlock as well as raise or crash, and `_render_in_threads` joined with no limit.
   Now its threads are daemons joined against a deadline; one still rendering is reported ("HUNG: n of 8 …") and the
   call returns. The mutation child uses 60 s, prints what hung and `os._exit`s; the outer timeout is 240 s, only a
   backstop. A hang counts as the mutation caught, as a crash already did. New test
   `test_a_render_that_never_returns_is_a_hang_reported_in_time` (proved by mutation). The child returns in under a
   second here (8 errors, no hang). Also `test_a_stopped_tool_gets_a_ctrl_c_first` now stands the child in (its real
   child raced its own start-up under load, a before-PR run 2026-11-23).

## Review lows (0.9.1)
The two low findings of the review of PR #79, fixed in 3d06be883 (lane L4, 2026-11-24):
- **(a) The mutation job was not path-gated.** Each job's first step after the checkout is now
  `python3 scripts/mutation_report.py <py|ts> --base … --head … --gate`: git and the runner's python3 only, nothing
  installed. It works out the same files and lines the part would mutate (`py_changed` / `ts_changed`). When there are
  none, the step sets `run=false`, the job summary says "skipped before the setup (the gate) … (what this part mutates)",
  and the app setup, the tool install and the run are skipped. A gate that breaks gives no answer: its step shows the
  failure (`continue-on-error`) and the part runs as it did before the gate (`if: … != 'false'`), so a broken gate never
  skips a part.
  Pinned: `test_the_gate_skips_a_part_with_no_line_to_mutate_and_says_so` (test_mutation_report.py) and
  `test_the_mutation_jobs_skip_their_setup_when_the_pr_changes_nothing_they_mutate` (test_workflow_pins.py).
- **(b) `scripts/related_tests.py` found only direct importers.** It now also goes ONE LEVEL UP: the test files that
  import a module which imports a changed one.
  - The cap: at most `PY_UP_CAP` = 10 level-up files, inside `PY_CAP` = 25 in all, direct importers first. So the hook
    is never slower than the old 25-file cap allowed.
  - Skipped: a package `__init__` is never followed as the middle (it re-exports into most of the tree). Each one is
    named in the step's note, and so is every level-up file past the cap ("one level up: N more …; 10 taken (at most
    10), M left to scripts/before_pr.sh and the PR's tier: …").
  - Measured on #67's change (decided.py + passage_boxes.py + passage_unlocated.json): 5 -> 15 files, 8 s -> 11 s
    (46 -> 103 tests, CI's markers). The `display` package `__init__` was not followed (named).
  - The mutation report keeps the direct importers (`depth=1`), because each mutant runs its whole list.
  - Tests: `test_one_level_up_reaches_the_tests_of_a_module_that_imports_the_change`,
    `test_one_level_up_has_its_own_cap_and_never_goes_through_an_init` (test_related_tests.py). The cap message is
    updated.
- Mutation-proved: 8 mutants, all killed (no level-up; follow an `__init__`; ignore the level-up cap; the report not at
  depth 1; the gate always "run"; the skip left out of the summary; a gate error escaping; one `if:` dropped).
