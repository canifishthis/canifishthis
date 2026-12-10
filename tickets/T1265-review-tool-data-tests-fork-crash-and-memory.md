# T1265 — Review-tool data tests: an intermittent fork crash and memory that is never released

Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

Holds the test flakes family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1265 | Review-tool data tests: an intermittent fork crash and memory that is never released | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Source: T1258's lane (2026-11-27; its hand-back in the planning chat's night notes `T1258/REPORT.md`, candidate fixes there and in
T1258's "Not done here"), and the CI failure on PR #366.

## The three faults
1. **Fork crash.** `git init` in the `wt` fixture (`pipeline/tests/test_review_write_through.py:105`) died with SIGSEGV in 2 of 4
   closed_areas runs ("crashed on child side of fork pre-exec"): PROJ 9.5.1's fork handler closes its sqlite handle in the child and
   sqlite's logging crashes there. The origin/main run and the rebased run were clean, so main is not proven free of it.
   Candidate fixes: start git through posix_spawn (absolute `/usr/bin/git`, `-C <repo>` instead of `cwd=`, `close_fds=False`, which
   runs no fork handlers), or make the temp repo once per module before PROJ is imported.
2. **Memory never released.** Each backend fixture drops and re-imports app/reuse, so the atlas caches load again (once per file;
   once per test in the function-scoped `wt` fixture) and the old copies stay: closed_areas goes 12 -> 20 -> 27 GB over its three
   needs_atlas tests; the five files in one process come to about 50 GB (the 49-53 GB kills). Until fixed they must run one file at a
   time. Options: release the caches on teardown, or load the backend once per session.
3. **CI blob fetch.** On #366 two review tests failed once: `git show 2bd29a26:<path>` (`MARKED_AT`,
   `pipeline/tests/test_review_proposals.py:110`) exited 128 because CI's lazy blob fetch failed. Make the tests fetch what they read
   (an explicit fetch of that commit, or a frozen fixture of the files).

## Acceptance
Ten closed_areas runs with no crash; in one process the resident size no longer grows test over test (the probe plugin's
per-test reading); the review tests pass on a fresh shallow CI clone.

Depends: none. Size: M. Model: Opus (1, 2), Sonnet (3). Owner: no.

## Merged in 2026-12-04 (T1412)
The owner approved these merges on 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T1272 — The name-sources tests leak state into the registry tests
(from T1272-pytest-state-leak.md; OPEN, no commits; a reviewer, 2026-11-28, reproduced on origin/main a18c6168b: 27 failed, 16 passed; Size S.)
`pipeline/tests/test_name_sources_t224.py` leaks state into `pipeline/tests/test_registry.py` in one pytest run (27 failures; each passes alone; not a 0.10.0 blocker): `python -m pytest pipeline/tests/test_name_sources_t224.py pipeline/tests/test_registry.py`. LEFT: find the shared state (a module-level cache, an undone monkeypatch, an env var, a written file); restore it with a fixture at the source; a guard so both files pass in either order (`rtk proxy`, unfiltered) and fails when the restore is removed.

### T1274 — The hangup test fails when the runner was started with nohup
(from T1274-hangup-test-under-nohup.md; IN PROGRESS, lane test/T1274-gate-tests-under-load part A, "A in its PR"; no commits recorded; three chats 2026-11-28; Size S.)
A. `test_app_dev_hangup_stops_every_server_process` (`pipeline/tests/test_makefile.py`) failed with `TimeoutExpired` at 13 s in two before_pr runs; cause: those runs were detached with `nohup`, which sets SIGHUP ignored, children inherit it and bash cannot trap a signal ignored on entry, so `scripts/app-dev.sh` never exited (origin/main 0c6453995: plain 3/3 pass 1.55 s, under nohup 2/2 timeouts at 13.13 s). Fix in its PR (test only, no timeout raised): the child starts with SIGHUP, SIGINT and SIGTERM at default (`preexec_fn=_signals_at_default`). Only `test_makefile.py` sends a real signal to a trapping child (`test_mutation_report.py`'s SIGINT test fakes `Popen` and `killpg`). Acceptance A: under `nohup` it passes; with app-dev.sh really broken it still fails.
LEFT: B. two render tests in `app/packages/ui-native/src/WaterScreen.sources.test.tsx` hit their 40 s timeout (plus vitest "Timeout calling onTaskUpdate") in before_pr runs of two unrelated branches the same hour, both passed on rerun, not reproduced: each `it.each(CASES)` case renders the whole WaterScreen over the fixture release in jsdom, opens every fold and presses every press target (`pressedSheets`), `waitFor` 20 s (`LOADED`) inside a 40 s test; the onTaskUpdate timeout is the main-process starvation T1041 met (`app/vitest.config.ts` maxWorkers = half the cores). Time each case alone and under a CPU hog; a test waits on the condition with a generous overall deadline or moves out of the loaded tier; a lane never just raises a timeout. 3. guard the nohup hole at the runner: `scripts/heavy.sh` (and `scripts/before_pr.sh`) refuse to start when SIGHUP is ignored on entry, naming the fix ("started under nohup: detach with `cmd > log 2>&1 &` or the agent's background run instead"), plus one AGENTS line under rule 18; detection needs a child, e.g. `python3 -c 'import signal,sys; sys.exit(signal.getsignal(signal.SIGHUP) == signal.SIG_IGN)'`; heavy.sh's own `trap on_stop ... HUP` is dead under nohup too; a pinned test. B acceptance: the cases pass beside a CPU hog with no timeout raised.

### T1275 — A release test that is ahead of the live release fails the local gate
(from T1275-release-test-ahead-of-the-live-release.md; OPEN, no commits; a lane's run 2026-11-28, not reproduced; Size S.)
`app/tools/seo/t1140.release.test.ts`, block "(T1140) a part of a water of several is named, never numbered" (line 53 the Squamish and the Gordon side channels; line 116 the prerendered pages) fails on any machine whose local live release is r-0aec88ed3edb (0.9.0, cut 2026-11-24), because da141d1cf `fix(T1140): under the water's name a part named "<water> <words>" is shown by its words` (2026-11-25) and 82e6de1f4 came after the release was cut; `scripts/before_pr.sh` fails its app suite in any checkout holding the live release until a release cut from current main exists (closes itself for T1140's case once the 0.10.0 release is local; the general hole stays). LEFT (propose, do not build here): a release-backed test names the release it expects or skips with a plain printed reason when the local release predates the change; never fails on a merely older release, never passes silently. 1. `liveReleaseAt` (`app/conformance/src/fixtureRelease.ts:90`) already skips with a reason and refuses a release whose section versions differ from `KNOWN_VERSIONS`; add the same kind of refusal for "older than the change": a test states the release (or deliver change) it needs, the skip reason says which it wants and which it found; `REGS_STORE_REQUIRED=1` stays a throw. 2. apply to `t1140.release.test.ts`, then look for other `*.release.test.ts` expectations changed after the live release was cut. Acceptance: on a checkout holding r-0aec88ed3edb the T1140 tests skip with the reason and `before_pr.sh` passes its app suite; on a release with the change they run and pass; a test needing a newer release cannot go green by skipping under `REGS_STORE_REQUIRED=1`.
