# T1300 — Fix the flaky tests seen at the 0.10.0 cut
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1300 | Fix the flaky tests seen at the 0.10.0 cut | OPEN | — | A, B, C, D below |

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
