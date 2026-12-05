# T1416 audit: where a pull request's time goes (2026-12-04, read-only)

Nothing was built or run for this page. Each number names its source. UTC times are GitHub's (22:57 local = 05:57Z).

## 1. The machine
- 18 cores, 48 GB (`sysctl hw.ncpu hw.memsize`). Load average 12.1-13.7 over 5 and 15 min at 22:58 local, 6.6 over 1 min
  (`uptime`); free memory 53 %; disk 293 GB free, 5 % used. Memory and disk are not the limit; CPU contention is.
- Running then (`heavy.sh --status`, `ps`): a side build (T1382, 27 min, one Python process at 100 % of one core, 22 GB), a
  testbed run (T1411), an Android emulator (qemu). The pool queue was empty: nothing waited for a slot at that moment.
- Same suite, different load: the whole app suite took 252-309 s on a quiet day (12-01) and 627 s and 560 s at 21:47-21:49 on
  12-04 with two other gates running (leftover `before-pr.*/app-suite.log` Duration lines). The vitest worker count drops
  under load too (`before-push: vitest workers 5: 18 cores, load 12.4 (the config's own: 9)`, wt-polish-push.log).
- `$TMPDIR` holds 32 GB and 68 `before-pr.*` dirs (every failed run keeps its logs); not a speed problem today, a disk one later.

## 2. Today's pull requests (gh pr view / gh run list, 12-04 20:00 to 12-05 05:57Z)
| PR | first commit | PR opened | merged | commits | notes |
|---|---|---|---|---|---|
| 592 code | 03:08 | 03:41 (+33) | 04:06 (+25) | 9 | last commit 03:24, PR open 17 min later |
| 593 docs | 04:17 | 04:18 | 04:21 (+3) | 1 | |
| 594 code | 04:11 | 04:23 (+12) | 04:49 (+26) | 2 | |
| 595 docs | 04:25 | 04:25 | 04:28 (+3) | 1 | |
| 596 code | 04:36 | 05:15 (+39) | open at 05:57 | 7 | CI cancelled once, re-run |
| 597 code | 04:31 | 05:20 (+49) | 05:45 (+25) | 2 | last commit 04:53, PR open 27 min later |

Over the last 40 merged PRs: docs-only PRs open to merge 3 min (a docs PR is cheap and fast); a code PR 24-39 min, median about 28
(`gh pr list --state merged`, createdAt to mergedAt; 70 and 85 min outliers).
A code PR therefore costs about 37-52 min from its last commit to merged: 592 42 min, 594 37, 597 52.

## 3. The path of one code PR, in order (typical, quiet machine)
| step | minutes | source |
|---|---|---|
| pre-push hook, changed areas: 13 steps, related vitest and pytest | 7 (425 s one sample), plus the push lock: a second hook waited 384 s | wt-polish-push.log (12-01) |
| `before_pr.sh`: whole app suite + no-data tier at once | tier 9-11 now (12-17 before T1409 landed 19:33); app 4.5-10 | leftover logs, "done rc= in 0hNNm" lines |
| PR CI (`pull_request`): `pipeline check` 11-12; app vitest shards 8-9; bundles and gates 2-3 | 10-13 | PR 592: 03:41:55 to 03:54:25; 597: 05:20:36 to 05:30:28 |
| MERGE QUEUE CI (`merge_group`): the same workflows, again | 11-13 | PR 597: group run 05:31:52 to 05:44:42, merged 05:45:07 |
| main `push` CI after the merge (not blocking, but it keeps runners busy) | 11-16 | gh run list: pipeline push median 15.5 min |
The same two suites therefore run four times for a code PR: before_pr, PR CI, merge-queue CI, main-push CI.

## 4. CI itself
- 300 recent runs: zero failed in the 23 `pull_request` runs and the 20 `merge_group` runs of today; 2-3 cancelled (a re-push).
  The local gate catches what CI would, so the PR CI almost never goes red: it is a confirmation, then confirmed again.
- Slowest job: `pipeline check` 747 s in run 47484300426: `Tests` 623 s (`pytest -n auto` on a 4-vCPU runner), generated-files
  check 53 s, pip 28 s. The app is already 4 shards at 8-9 min each; pipeline is one job. The repo is public: more shards cost
  no Actions minutes.
- The ruleset (`gh api .../rules/branches/main`): merge queue ALLGREEN, max 5, `strict_required_status_checks_policy: false`,
  required checks are the four `ok` jobs.

## 5. Gate failures and reruns
- 35 `before-pr.*` dirs with logs 12-01 to 12-04 are failed or stopped runs (a pass deletes its logs): about 9 a day.
  What failed was real, not flaky: `tools/check-size.test.ts`, `check-tickets.test.ts`, `check-boundaries`, adapter contract
  render tests, `test_readmes_name_every_tool`, `test_source_registry`, `test_dfo_wording`, `test_before_pr` (leftover logs).
  Several are repo-wide guard tests that need one file, yet they surface at minute 5-10 of a 10-17 min run, then the lane
  fixes and reruns 10+ min.
- No timeouts under load in the leftover logs; the cost of load is a run taking up to 2.3x as long, not a failure.
- No history exists for heavy.sh waits, pool pauses or spike stops (T1409 added history for builds only), so queue wait and
  pause counts are NOT measured. The one recorded wait is the 384 s push lock above.

## 6. Agent overhead (what the logs show, no transcripts read)
- PR 592: 9 commits in 16 min, then 17 min to open; 597: 27 min between the last commit and the PR. These are the gates
  running in the lane's chat while it waits: the chat re-reads its context each turn (W45) and only polls.
- AGENTS 18 asks Tier 0 while iterating; the leftover logs show whole-suite runs only at before_pr, as intended. The repeat
  is across tools (hook, before_pr, CI, queue), not within the lane.

## 7. Ranking (minutes of wall time per code PR; a day has 6-10 code PRs)
1. Merge-queue CI repeats the PR's CI: 11-13 min, every code PR.
2. before_pr, then the PR, then CI run one after the other although CI starts the same suites: 10-13 min can overlap.
3. `pipeline check` is one 12-min job on 4 vCPUs, paid twice (PR and queue): 6 min saved each.
4. The pre-push hook repeats what before_pr just ran (related tests are inside the whole suites), plus the push lock: 3-7 min.
5. Guard failures found late: about 9 reruns a day, 5-10 min lost in each.
6. (per release, not per PR) The data build, 91-108 min: T1410 already scopes it; T1409 took the rehearsal tier from 12-17 to
   9-11 min. Ranked first by size, but it is paid a few times a month, not per PR.

## 8. Fixes
Savings are estimates from the numbers above, per code PR; baseline 37-52 min last commit to merged.
- F1 pre-push hook skips the related tests when `before_pr` passed on the same tree hash and base (a pass records the hash in
  `~/.cache`; a failed run never does). The hook still runs the fast steps. Saves 3-5 min and most lock waits. Risk none: same
  tests, proven on the same tree. Size S. (The hook should print each step's seconds, which it does not now, so F1 is sized
  from one 425 s total.)
- F2 `before_pr` runs the cheap repo-wide guard files first (check-size, check-tickets, check-boundaries, readmes, registry;
  AGENTS 20a wants this: "a late failure a cheap check could have caught gets that check added"), then the long suites. A
  failing run ends in about 1 min, not 5-10. Saves 5-10 min on each of ~9 failed runs a day. Risk none. Size S.
- F3 shard `pipeline check`'s tests 3-4 ways with the same partition proof app-ci already has. 12 min to about 6, on the PR run
  and the queue run. Saves 6 min per CI pass. Risk none if the partition check is kept; costs no minutes (public repo). Size S-M.
- F4 open the PR right after the hook and run `before_pr` beside its CI; enqueue (`gh pr merge --auto`) only on PASS. Needs the
  owner's word: AGENTS says before_pr runs before the PR is opened. Saves 9-12 min (CI hides behind the local gate). Risk none:
  nothing is enqueued without PASS, W46 unchanged. Size S (AGENTS wording, one script flag).
- F5 merge-queue run only the guards plus `ok` jobs when main has not moved since the PR's CI base (same base SHA, so the group
  commit is the tested tree); run the full suites when it moved. Saves 11-13 min. Risk low: two lanes whose changes only clash
  together are caught by the full run when the base differs, and the `main push` CI still runs. Size M, and the owner's word
  (a change to the required-check meaning).
- F6 heavy.sh and before_pr append one history line each (label, queued s, ran s, rc, pause count). Saves nothing itself; it
  makes the next audit measured. Size S.
- F7 clear stale `before-pr.*` dirs older than 3 days when a gate starts. Disk only.
- T1410 (data build) stays as scoped; per release.

## 9. Options
- A: F1 + F2 + F3 + F6 + F7. No owner ruling needed. About 10-14 min per code PR (37-52 to about 27-38), fewer reruns. No risk to
  what is tested.
- B (recommended): A + F4. About 20-24 min saved (to about 17-27). Needs one AGENTS line from the owner. Nothing runs less.
- C: B + F5. About 30-35 min saved (to about 10-17), the largest cut. Risk low (above); a red main is possible for one pair of
  clashing PRs, caught by main-push CI 13 min later.
- D: C + drop the local whole-suite gate and let CI be the only whole-suite run. Saves only 1-5 min more once B overlaps them,
  and CI would go red where it now almost never does (0 red in 23 runs). Not recommended; listed so the choice is seen.
