# T1493 — Lane B notes (step 1: flakes out, gates side by side)

Lane B of the T1493 CI/CD work (2026-12-09). Finds and proofs per PR; the ticket file is not edited here.

## B1 — two gates side by side (branch test/T1493-b1-side-by-side)

What changed:
- `app/vitest.config.ts`: the local worker cap is a third of the cores (6 on this 18-core Mac; was half, 9), fewer
  under load (cores minus the 1-minute load average, at least 2: the push hook's rule, now every local run's); CI
  stays at 2; vitest's own VITEST_MAX_FORKS still wins. The render project has an explicit 30 s per-test timeout,
  as the logic project (it had vitest's 5 s). `scripts/before_push.py` `config_workers` mirrors it (cores // 3) and
  the two string pins follow (coordinator's yes, 2026-12-09: lane A's files, those three lines only).
- `pipeline/tests/machine_state.py`: pytest's `tmp_path` root is per checkout (`<tmp>/pytest-wt-<name>-<8 hex>`,
  `worktree_temproot`), no longer the shared `pytest-of-<user>` two gates raced on (T1453). Pinned by
  `test_each_checkout_has_its_own_tmp_path_root`. `pytest-chunked.sh` already gives each chunk its own `--basetemp`.

Measured (whole vitest suite, two worktrees at once through heavy.sh, other lanes' tests running too):

| run | workers each | result | wall |
|---|---|---|---|
| baseline (origin/main) | 9 + 9 | one suite exit 1: `Timeout calling "onTaskUpdate"`, all 10,906 tests passed | 442 s, 429 s |
| B1 cap | 6 + 6 | both pass, 0 errors | 532 s, 533 s (load average 85-116) |

The second baseline suite started 60 s after the first (heavy.sh's ramp); the capped pair started together.

Two full `before_pr.sh` gates at once with the fixed third (6 + 6), while lanes A, D and budgets ran gates too (heavy.sh
admits on memory only: ~4 gates on 18 cores): both FAIL, 1142 s and 1240 s. One app suite: `Timeout calling
"onTaskUpdate"`, all tests passed; the other: `WaterScreen.sources.test.tsx` "gnis:12227" past its 40 s (17 s alone). Both
tiers: the old pin of the half-cores line. Hence the load-following cap above. Heavy.sh CPU admission: the coordinator files it.

B1 gates (load-following cap): see the PR comment.

## For other lanes (snippets, not edited here)

- Lane C (`make clean`): the pytest roots are now `$TMPDIR/pytest-wt-*` (one per checkout); prune them with the
  worktree they belong to, beside `pytest-of-*`.
- Six vitest tests run over 60 s in a lone suite (baseline JSON reporter): the system-text sweeps (water-regs 163 s,
  more 110 s, shell-map 91 s, sheets-states 70 s, spots-first-run 70 s) and `tools/seo/site.test.ts` (T1042, 82 s).
  The step-1 rule "over 60 s outside the slow tier fails" needs a vitest slow tier for them first (B2+).

## Red-then-green (gate-history.tsv, 2026-12-05 00:11 to 12-09 20:47)

129 full gates; 38 FAIL; 25 FAIL followed by a PASS on the same worktree and branch within the hour (19.4 % of full
runs; 18 of the 25 were the app suite alone). The file has no tree hash, so a real fix between the two runs is not
told apart from a flake: an upper bound. Measured by the script in B2's PR once each gate line carries its tree.

## B2a — the dropped click (branch test/T1493-b2-flakes)

Cause of both named app flakes (T1493 item 2): `T1189.info-depth.shell` "a kept Stocked-or-other layer choice ..."
(also its "Depth on Info is the Info tab's OWN state", same line) and `useCorridorSave.native` "(review 7) Download
saves the stretch". react-native-web configures a Pressable's press handler in a passive effect (`usePressEvents`), so
after a commit the DOM says enabled while the press still holds the old config; a `waitFor` that saw the DOM change
resolved on Testing Library's `setTimeout(0)` drain, which under load fires before the Scheduler's effects task, and the
next click was dropped. Probe (14 runs at once, both files): every failure was a click on an element whose aria-disabled
was off doing nothing (Depth stayed unchecked; Download stayed enabled, nothing saved). Not the assertion's fault.

Fix (`app/tools/render-setup.ts`): every async wait (waitFor, findBy*) also waits for a Normal-priority Scheduler task
of its own, which runs after every task of that priority queued before it (an Idle task starved behind a hook that
re-renders for ever: 3 timeouts in packages/ui render tests, so Normal). `scheduler` 0.28.0 (react-dom 19.3's own)
declared as a devDependency. No assertion, timeout or retry changed.

| both files, 14 at once | runs | failed |
|---|---|---|
| before | 224 | 10 (4.5 %) |
| after | 168 | 0 |

Rate measurement: `gate-history.tsv` has no tree hash; 25 of 129 full gates (19.4 %, 12-05..12-09) were a FAIL then a
PASS on the same worktree and branch within the hour, 18 of them the app suite alone: an upper bound (real fixes in
between are not told apart). From now on step 0's `gate-log.jsonl` carries the tree: red-then-green = trees with a FAIL
and a later PASS of the same stage, over a week of trees (3 lines so far, none red). Target < 5 %.

Cost seen: with other lanes loading the Mac (load average 30-39), B1's load-following cap ran this branch's whole suite
on 2 workers: 1384 s wall (summed test time 1653 s, as at 9 workers: 1550 s, 294 s wall). Green but slow; a higher
floor (4) is a trade to weigh with step 0's numbers.

## B2b — the one rerun, and a third flake (#746)

- `app/tools/vitest-rpc-rerun.mjs`: a run with zero failed tests and files whose every counted error is
  `[vitest-worker]: Timeout calling "..."` runs once more, said aloud; anything else exits as it was. Wiring is lane A's:
  `before_pr.sh` app suite and app-ci's shards call it instead of `vitest run`.
- `packages/data/src/release/background.test.ts` "a tap during a background download": a flag set in the prefetch's
  `.then` read one await early under load (#746's first gate); now awaits the prefetch's own promise.
- #746's first gate (branch before #745) failed on the corridor flake #745 fixed: it occurs in real gates.

## B3 — the slow tier and the 60 s cap

- Tier name: vitest project **`slow`**, files `app/tools/**/*.slow.test.{ts,tsx}`: the six `system-text-sweep.*`
  shards and `tools/seo/site.days.slow.test.ts` (the T1042 year of descriptions, split out of `site.test.ts`).
- `logic` and `render` exclude it and load `tools/test-time-cap.ts`: a test over 60 s there fails ON CI (`CI` set), naming
  the way out; locally it warns: water-view-tabs ran 5 s quiet and 60.4 s in #752's gate at load ~70.
  Proved with a 61 s scratch test (failed at 61.0 s; a 1 s one beside it passed).
  Whole suite at load ~40: 1068 files passed; the tier's tests 32-113 s; nothing outside it over 30 s.
  Not pytest's `slow` marker (never run in CI): the vitest tier is to run on every PR.
- For lane A: a plain `vitest run` (before_pr, app-ci `--shard=i/6`) still runs all three projects, so nothing drops
  until a CI job runs `pnpm run test --project slow` and the shards pass `--project logic --project render`.
- Margin: under a gate's load `water-view-tabs` ran 41 s and `water-map-steps-layout` 46 s; heavier load could tip them
  over 60 s. Watch step 0's slowest list; move them to the tier by name if they near the cap.

## B10 — T1300 B, T1265 and the rate (2026-12-10; a measurement, no code)

- **PROJ fork crash (T1300 B, T1265 1): fixed at the cause in d1bd08cf6** (`pipeline/common/git_spawn.py`: git by
  posix_spawn, no fork handler runs; pinned by `test_git_spawn.py`). Checked on main: `test_review_closed_areas.py`
  needs_atlas set, 4 runs (3 with the atlas loaded, one more) and 1 run of the write-through file: no SIGSEGV. The crash
  itself no longer reproduces even through the old path: pyproj Transformer loaded, then `subprocess.run(["git","init"],
  cwd=...)` (fork path) 8 processes at once x 150 = 1200 spawns, 0 failed; the git_spawn path 1200, 0 failed. So there is no
  before/after number to show on this OS (Darwin 27.2, PROJ 9.5.1); the fix stays, its pin is the proof.
- **Memory never released (T1265 2): not real any more.** Peak resident of the three needs_atlas tests in one process:
  12.4, 14.4, 13.0 GB over 3 runs (the ticket saw 12 -> 20 -> 27 GB). One atlas copy, no growth per test. A try that dropped
  the build caches (`reuse.invalidate_caches()` + `gc.collect()`) in the `wt` teardown gave 13.4 and 13.7 GB: no change,
  so not committed.
- **CI blob fetch (T1265 3): done** (#758, frozen copies).
- **Open find, not mine:** with the atlas symlinked from the main checkout, `test_a_stretch_end_placed_by_hand_is_resolved_on_the_water_and_stamped`
  FAILS in every run (4 of 4; the other two pass). Another chat (T1519) is on this file; I left it.
- **`system-text-labels.test.ts` "the floating line ... touch targets" (ETIMEDOUT 120 s at load ~45, #753): not reproduced.**
  Alone 1.5-2 s (3 of 3); 14 vitest processes at once x 3 rounds = 42 of 42 pass, none slow. A child that takes 2 s alone and
  120 s once is a hang (headless Chrome start or a CDP wait: `tools/regs-web/cdp.mjs` `open` has no timeout on the "DevTools
  listening" line), not slowness, so the slow tier would not help. Fixed in B11: `cdp.mjs open` takes a launch deadline
  (`launchMs`, 30 s, `CDP_LAUNCH_MS`) and fails with "launch: Chrome ... did not print DevTools listening within N ms",
  killing the process; `cdp.test.ts` pins it with a fake Chrome that sleeps (fails in 0.3 s, naming the stage). The hang
  itself was never reproduced, so no failure-rate number: the proof is the 0.3 s named failure in place of a 120 s wait.

## Red-then-green from gate-log.jsonl (84 lines, 2026-12-10 05:12Z to 17:06Z: under one day)

Trees with a FAIL and a later PASS of the same stage: `before-pr:full` 3 of 24 trees (12.5 %; 6 trees had a FAIL; both
FAILs `app=1`); `pre-push` 5 of 42 trees (11.9 %; 9 had a FAIL). A same-tree FAIL then PASS is a flake or the machine,
never a fix. Window too short: the target (<5 % over a week) is judged from 2026-12-17 on; today's rate is above it.
Recompute: group lines by (stage, tree minus `dirty:`), count trees with FAIL before PASS, over all trees of that stage.

## Left from step 1 (not done by lane B, with what was found)

- Quarantine marker that opens a ticket and refuses G14's list: not built. Needs a pytest marker and a vitest wrapper
  that still run the test, report it non-blocking with its ticket id, and refuse `test_answers_26.py`, DFO wording,
  goldens and follows by path; the CI reading is lane A's.
- T1300 B (PROJ fork crash; OS_ACTIVITY_MODE), C/E (`scripts/tests/heavy.test.sh` cases 29/31 under load), D
  (`chart.render.test.tsx` fixed wait), T1265 (review-tool fork crash, memory, CI blob fetch): not started.
- heavy.sh admits on memory only (coordinator files it): four gates at once put ~40 busy processes on 18 cores.

## Lane B close (2026-12-10): what step 1 leaves

Done: B1 side-by-side gates and the load-following worker cap; B2 the dropped-click flakes (4.5 % -> 0 of 168) and the one
RPC rerun; B3 the slow tier and 60 s cap; quarantine (#754); T1300 C/D/E; the PROJ fork crash (posix_spawn, no longer
reproducing); the CI blob fetch (#758); the cdp launch deadline (B11). T1265's memory item is not real on main (peak 13 GB
flat over three needs_atlas tests).

Left:
- **Red-then-green is 12.5 % of full-gate trees (3 of 24) and 11.9 % of pre-push trees (5 of 42)** on one day of gate-log
  (2026-12-10). The target is under 5 % over a week, so **step 3 (CI as the authority, no local suites) is judged from about
  2026-12-17** by re-running the grouping in this file's B10 section; the number is above target today.
- `test_a_stretch_end_placed_by_hand_is_resolved_on_the_water_and_stamped` failed 6 of 6 with the main checkout's atlas (T1519's).
- The floating-line hang is unexplained (never reproduced); with B11 it names its stage if it comes back.
- heavy.sh admits on memory only (the coordinator's); margins of `water-view-tabs` / `water-map-steps-layout` to the 60 s cap.
- The load-following cap's floor of 2 workers is slow under load (1384 s suite): a floor of 4 is to weigh with step 0 numbers.
