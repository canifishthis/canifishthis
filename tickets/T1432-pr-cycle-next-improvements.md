# T1432 — Pull request cycle, next improvements (after 0.12)
Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1432 | Pull request cycle, next improvements (after 0.12) | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Source: owner 2026-12-05: "make ticket for future improvements to make on the pr development sysle (after 0.12)".
Background: T1416 (the audit, `T1416-files/audit.md`, and what A, B and C measured).

## Work
Re-time ordinary code PRs first; then bring whole options to the owner. Nothing here is picked yet, and no guard is
loosened (W46). Candidates, longest first:

1. The pre-push hook takes 6.5-12 min before a PR can open, and `before_pr` then runs the tests again. (#613, #616)
2. `before_pr` took 10-11 min on #613 and #616 against 7.5 on #608: find out why (`gate-history.tsv`,
   `heavy-history.tsv`).
3. The slowest app vitest CI shard is about 10 min: balance the shards or add one.
4. The merge queue still takes 5-6 min on a light run: app `gates` (3.3 min) and pipeline `check` (2 min).
5. The main push's CI runs the suites once more after the merge (audit: four runs per code PR).
6. Hardening: the green-mark lookup does not check which workflow uploaded the artifact (`scripts/ci_paths.py`).
7. `scripts/tests/heavy.test.sh` "owner file records the job's group" failed once under load (#608).

Added 2026-12-05 from the night timing (T1416, "Ordinary code PRs timed after A + B + C"): #622 took 34 min from
its last push, #625 18.3 and #626 17.1.

8. `before_pr.sh --enqueue` printed "enqueued" on a PR that conflicted with main (#626): `gh pr merge --auto` only
   arms auto-merge, and the PR's CI does not run. Option: check `mergeStateStatus` (or `git merge-tree` against
   origin/main) before the 7 min run, and stop with "merge main first". Lost 12.6 min plus one 414 s before_pr run.
9. The pre-push hook took 13.9 min on #622 (while device runs were going) and 2.4-3 min on #625 and #626.
   Rejected hook runs cost 47 min on #622 and 32 min on #625. Some tests failed while the Mac was busy: a Depth
   picker test, and vitest-worker `onTaskUpdate` timeouts in #624's first before_pr (lane report; gate-history shows
   only the FAIL). Some checks came late and could run first (`scripts/fast-fail.sh`): the layer-boundaries
   `node:fs` rule and the commit header length. Options: move those checks into fast-fail; run the hook's tests with
   fewer workers when heavy.sh shows a device job.
10. When main moves during a PR's CI, the merge group re-runs all the app tests (#622 10.3 min, #615 9.4 min). The
    merge-queue change (T1416 option C) does this by design. Option: re-run only the shards whose paths changed between the PR's base and the queue's base.
11. With a short hook, the PR's app CI job (7.9-10.7 min) is the slowest step (also item 3). Option: one more vitest
    shard, or balance the shards by measured time.

## Acceptance
A fresh timing of ordinary code PRs is written here; each fix the owner picks has its own ticket. The goal stays
under 20 min from the last push to merged.

Depends: 0.12.0 released. Size: M. Owner: yes (picks the fixes). Default: change nothing until he picks.
