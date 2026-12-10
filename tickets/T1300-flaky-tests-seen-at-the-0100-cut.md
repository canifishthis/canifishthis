# T1300 — Fix the flaky tests seen at the 0.10.0 cut
Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1300 | Fix the flaky tests seen at the 0.10.0 cut | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Source: owner, 2026-11-29, after a CI rerun at the 0.10.0 release run: "Add ticket to fix flaky tests like that".
Each one stopped the release run once; A and C passed untouched on a rerun, B needed a setting. See also T1274 (B: WaterScreen timeouts).
## A. `T1189.info-depth.shell.test.tsx`: "while the file is read the Depth cell says 'Checking'"
- Seen: app-ci run 46290364370 on 109f31f05 (a fixtures-only commit), vitest shard 2/4: expected
  `[..., 'runs runs']`, got `[..., 'plain plain']`. Passed on the job's rerun and 3 of 3 locally.
- Likely: the test reads the busy state after the file read has already finished on a fast or loaded runner. Hold
  the read open in the test (a promise the test resolves) so "Checking" is asserted while it is truly pending.
## B. `test_review_closed_areas.py`: the two `needs_atlas` tests crash in their set-up on macOS
- Seen: release follows, data tier, 2026-11-29: `git init` in the `wt` fixture
  (`pipeline/tests/test_review_write_through.py`) died with SIGSEGV, 2 of 2 runs. Crash report: "crashed on child
  side of fork pre-exec" in PROJ's at-fork handler closing its sqlite database, which calls `os_log`.
- With `OS_ACTIVITY_MODE=disable` the file passes 10 of 10; the release run used that. Not release content.
- Fix to find: start the child without fork (`posix_spawn`), or close PROJ's database before the fixture forks, or
  set the variable in the test runner for macOS and say why. Not checked: whether CI (Linux, no atlas) can ever hit it.
## C. `scripts/heavy.sh` timing step in fast-fail
- Seen: one fast-fail step failed on timing in the release rehearsal of 2026-11-28 and passed on rerun (log lost
  with the chat's scratchpad if not copied). Reproduce first; drop this item if it cannot be reproduced.
## D. `chart.render.test.tsx` waits a fixed time (from T1070, dropped 2026-11-30)
- `app/packages/ui/src/chart.render.test.tsx` waits with a fixed `setTimeout`; replace it with a condition wait. Under
  load vitest also printed "Timeout calling onTaskUpdate": find why (worker count under `heavy.sh`?).
## E. Seen 2026-12-03 under load (T1155; owner: "we also want to make flaky tests better later that should be a future ticket")
- `scripts/tests/heavy.test.sh` (C above, reproduced): case 29 ("a paused job whose wrapper was SIGKILLed": "its slot
  still says paused") failed in build-apk's fast-fail; run again alone, case 29 passed and case 31 ("a paused job
  resumes when no other job runs": "b resumed with free 15 %") failed. Load average 43-68. It stopped a Play build,
  so fast-fail was skipped once with the owner's yes.
- `packages/ui-native/src/regs/palette.render.test.tsx`, "light palette ... vedder_515 ... rule 1": timed out at
  5108 ms against vitest's 5000 ms in before_pr's app suite; 184 of 184 passed run again alone.
## Acceptance
A and B pass 20 runs in a row beside a CPU hog, with no timeout raised and no retry added. A lane never just raises
a timeout or adds a retry to get green.
Depends: none. Size: S. Owner: no. Default: n/a.

## Merged in 2026-12-04 (T1412)
The owner approved these merges on 2026-12-04 (T1412): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T1356 — T1189.info-depth.shell.test.tsx fails under load and passes alone
(from T1356-info-depth-shell-test-flakes-under-load.md; OPEN, no commits; the 0.11 app fixes chat, 2026-12-01; Size S.) Same test as item A above, seen three more times: (1) the polish branch's `before_pr.sh` app suite (2 runs on a busy Mac): `TestingLibraryElementError: Unable to find an accessible element with the role "radio" and name "Depth: lakes with a depth survey"`, in "a fresh start asks for nothing; opening Info asks once; with the file th…"; (2) #508's CI `vitest (2/4)`, "while the file is read the Depth cell says 'Checking' (greyed, busy), never absent and never 'No data yet'": `expected [ 'true', 'true', true, 'plain plain' ] to deeply equal [ 'true', 'true', true, 'runs runs' ]`, a re-run passed; (3) 2026-12-01 ~05:00 the T1296 chat's `before_pr.sh` on `feat/T1296-depth-freeze` (5dad6f6fd), the same assertion; alone it passes 4 of 4 (3 of 3 on that branch). LEFT: read the file's waits (a timer, a `waitFor` with the default timeout, an unawaited promise); wait on the state the test asserts with an explicit timeout in line with the suite's other shell tests; run the file 20 times under load (two `heavy.sh` jobs) before and after: 20 of 20 pass, the failing assertions above pinned.

### T1360 — The Info picker's "Checking" depth test fails under CI load
(from T1360-info-depth-checking-test-flaky-in-ci.md; OPEN — left (Claude): find the race and fix it; never loosen the assertion (W46); no commits.) Seen 2026-12-02 in the merge queue for #530 (T1299; run 46794719593, vitest 2/4): the same "Checking" test, expected `[ 'true', 'true', true, 'runs runs' ]`, received `[ 'true', 'true', true, 'plain plain' ]`; it passed in that PR's own checks, in its before_pr, and 5 of 5 locally; the re-queued run merged; #530 touched nothing on the Info picker. LEFT: find the race in the test or the cell and fix it (item A above; same fix).
