# T1384 — heavy.sh runs as many jobs as memory allows, and pauses or stops the newest when memory spikes

Status: DONE — 7274fd3e3, 41bf7c3fb, 192426f1d, 066d97b85, 349526316 (#551); before_pr.sh's app suite joined the pool in the follow-up PR.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1384 | heavy.sh runs as many jobs as memory allows, and pauses or stops the newest when memory spikes | DONE | 7274fd3e3, 41bf7c3fb, 192426f1d, 066d97b85, 349526316 (#551) | — (before_pr.sh's app suite joined the pool in the follow-up) |

Source: owner 2026-12-03, verbatim, in order: "can you see if the other chat is actually using heavy? the computer
still has a lot of resoruces heavy should be able to manage the queueing"; "we shoudl let heavy decide how many ...
based on resources"; "heavy shoudl allow as many as possible based on resources you can update script"; "it also
should kill or pause jobs as needed if reosurces spike". This replaces his 2026-11-30 "two machine-wide, never three".

## What was wrong (measured 2026-12-03 14:02)
A job without `HEAVY_LOCK` always waits on lane 1. `cmp-content` (the repo-move chat) waited behind a `before_pr` tier
run on lane 1 while lanes 2 and 3 sat free, with 73 % of memory free and 360 GB of disk free. Each wrapper also kills
its own job at 6 % free, so one spike can kill every running job at once, not just the one that caused it.

## The change
1. **A pool.** A job with no `HEAVY_LOCK` joins one shared line (first come, first served, as T1225) and takes any
   free slot (`heavy-job.lock`, `heavy-job-2.lock`, … up to `HEAVY_MAX_SLOTS`, default the core count). It starts only
   when free memory is at or over its start gate, no job started in the last `HEAVY_RAMP` seconds (default 60: memory
   use takes time to show), and no job is paused for memory. It waits for memory BEFORE it takes a slot, so a waiting
   job holds nothing. A slot with its own waiters (an explicit `HEAVY_LOCK` line) is left to them.
2. **Explicit lanes stay.** `HEAVY_LOCK=<slot>` works as before (the iOS chat's lane 2, `before_pr`'s app suite).
3. **Spikes, newest first.** Every wrapper reads the same picture (each slot's owner file and a `state:` line):
   - free under `HEAVY_PAUSE_PCT` (12): the NEWEST running job is paused (SIGSTOP to its group), one at a time,
     `HEAVY_SETTLE` s (30) apart; the last running job is never paused (pausing it frees nothing).
   - free under `KILL_PCT` (6): the newest job, paused or not, is stopped (exit 137), one at a time, `HEAVY_SETTLE`
     apart. Before this change every job killed itself at once.
   - free back at or over `HEAVY_RESUME_PCT` (25): the OLDEST paused job resumes (SIGCONT), one at a time.
   - the per-job footprint cap and the disk guard stay as they are.
4. A stop signal to a paused job's wrapper resumes the job before TERM (a stopped process does not act on TERM).
5. `--status` lists every slot in use, the pool line, and which jobs are paused.

## Risk, said up front
A paused job's clock keeps running: a test with a wall-clock timeout can fail after it resumes. The newest job pays
first, and before this change the same spike killed it outright.

## Acceptance
`scripts/tests/heavy.test.sh` gains tests for each point above (the stubbed memory reading drives the spike), and the
old tests pass. The heavy.sh from before this change can still run beside it on the same slots (its locks are mkdir
locks; it sees lanes 1-3 only). AGENTS rule 18 says heavy.sh decides how many run. Severity: tooling. Owner: none.

## Owner

- [x] 2026-12-03 — How many heavy jobs at once? → "we shoudl let heavy decide how many ... based on resources";
  "heavy shoudl allow as many as possible based on resources you can update script"; "it also should kill or pause
  jobs as needed if reosurces spike".
- [x] 2026-12-03 — before_pr.sh's app suite into the pool too? → "okay do this when possible": done in the follow-up
  to #551 (`BEFORE_PR_APP_LOCK` still pins a lane).
