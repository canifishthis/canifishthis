# T1493 lane A: notes (CI, gates, the gate log)

Lane A owns `.github/workflows/**`, `scripts/ci_paths.py`, `fast-fail.sh`, `before_pr.sh`, `before_push.py`,
`.githooks/` and the pipeline tests' timing fixtures. Each PR's proof is a number against `baseline.md`.

## A1: step 0, the baseline

- `scripts/gate_log.py` (spec: `spec-gate-log.md`): a JSONL line from `before_pr.sh`, the pre-push hook (logged by
  `before_push.py`'s `__main__` only: the tests call `main()`, so they never write this Mac's log; the hook's
  `exec` line stays as `test_before_push.py` pins it) and `fast-fail.sh` (an EXIT trap writes the FAIL line when a
  step stops the run under `set -e`). CI: each workflow's `ok` job writes one line per job from the Actions API, a
  table on the summary page and a 90-day artifact; the test shards keep JUnit / vitest JSON (30 days) and print
  their 15 slowest tests.
- `scripts/gate_report.py`: the weekly table. Found: `gh run list` and the filtered runs API both stop at 1000
  runs (about 2.5 days of this repo), so it asks the API in 6-hour slices and warns when a slice hits the cap.
- Pins changed in `test_workflow_pins.py`: the `ok` job's verdict is found at steps[1] (the gate log comes after
  it); the vitest leg's `run` list adds the slowest-tests line; the "reports after a red step" check now names the
  `--ran` step and every step after it.
- Not covered (not lane A's files): the release preflight and its follows stage (`pipeline/release.py`) write no
  gate-log line yet; a one-line call `python3 scripts/gate_log.py line --stage release:<stage> --seconds N
  --result PASS|FAIL` at each stage end would add them. Non-required workflows (mutation, store-shots, feeds-*)
  have no gate log.
- Baseline finds: CI red-then-green is ~0 % (2 of 2140 runs re-run to green; people push again instead) while the
  Mac's is 79 % (30 of 38 full FAILs passed within the hour): the flakes are the Mac's load, not CI's. Docs-only PR
  CI already meets "<2 min" at the median. The PR wall is the slowest app vitest leg.
- Found in my own first push: `test_gate_proof.py` runs `before_pr.sh` with a test `GATE_HISTORY`, and its gate-log
  line went to this Mac's real log; a test's `GATE_HISTORY` now keeps the line beside it. `test_ci_shards.py` pins
  `--shard` as the Tests line's last flag, so `--junitxml` goes before it.

## A3: step 2, fast and complete CI

### G1 / G2: every fast-fail.sh step, its CI twin, its kind

CI-provable = reads only the tree; machine-state = reads this Mac (data/, LATEST, the review app's packages, macOS
tools): never in CI, never skipped by a proof (G2). "ci-fast" = docs-ci's new every-PR job runs it (fast-fail.sh
itself, limited by name: `CI_FAST_STEPS`, pinned in `test_workflow_pins.py`).

| fast-fail step | kind | where else it runs |
|---|---|---|
| no conflict markers | CI-provable | **ci-fast** (none before) |
| deploy/ plain-JS imports resolve | CI-provable | pipeline tier: `test_t1339_catch_before_the_pr.py` |
| shell scripts parse (bash -n) | CI-provable | **ci-fast** (none before) |
| no tracked node_modules | CI-provable | **ci-fast** (none before) |
| heavy.sh shell test | machine-state (heavy.sh reads `memory_pressure`, `sysctl`: macOS) | none; Mac only |
| start-workflow.sh shell test | CI-provable | pipeline tier: `test_release_follows.py` |
| app version has its changelog entry | CI-provable | app-ci gates (`check:fast` → `changelog`) |
| app version in the app-reads table | CI-provable | app-ci gates (`check:fast` → `app-reads`), `test_app_reads.py` |
| CI: curated paths / match artifacts / waters files / generated files | CI-provable | pipeline-ci `check` (the same step, read from the YAML) |
| smoke set derived by rule | CI-provable | pipeline tier: `test_smoke_coverage.py` |
| no silent skips / one curated writer / watershed codes | CI-provable | pipeline tier (their test files) |
| the mini chain | CI-provable | pipeline-ci `check` (mini release) + tier (`test_mini_release.py` …) |
| every source scanner / every review test / test-env contract / make verbs / test anchors | CI-provable | pipeline tier (the same files) |
| no hardcoded curated or source paths | CI-provable | pipeline-ci `check` (the same step) |
| changed Python compiles | CI-provable | **ci-fast** (the tier imports only what tests import) |
| format pairs (Python writer = app reader) | CI-provable | **ci-fast** (none before) |
| every curated cut label names a place | machine-state (`--with-data`: the live atlas) | release preflight |
| feeds worker tests | CI-provable | feeds-worker-ci |
| feed formats / DFO / trout / access vectors `--check` | CI-provable | pipeline tier: `test_feed_formats`, `test_dfo_vectors`, `test_trout_vectors`, `test_access_tags` |
| data: goldens / review marks landed / wrong saves / override ids / depth placings / /changes budget | machine-state | release preflight (`FAST_FAIL_DATA=1`) |
| every classified water is in the corpus (no `data:` prefix) | machine-state (G2: reads this Mac's corpus state) | release preflight; tagged by G2, step 6 gives it the `data:` prefix |
| app gates (check:fast) | CI-provable | app-ci `gates` |
| changed pipeline tests as CI | CI-provable | pipeline-ci `tests` |
| review app frontend typechecks | CI-provable (needs its packages) | **ci-fast** (installs them only when the frontend changed) |
| review app backend tests | CI-provable | pipeline tier (`test_curation_review*`) |
| vitest on changed app files | CI-provable | app-ci `vitest` |

### What A3a changes

- **Caches**: `.github/actions/py-setup` restores a `.venv` keyed on OS + exact Python + hash(requirements,
  constraints); on a miss it installs and saves at once (mutation.yml adds its tools to `.venv` later: a plain
  end-of-job save would have cached them). Used by pipeline-ci `check` / `tests` and docs-ci `ci-fast`; app-setup writes the same steps out (app/tools/feeds-gate.test.ts reads the venv build in that file), pinned equal by `test_the_venv_cache_is_one_rule_in_both_setups`.
- **Lane C's regen check** (#739): ci-fast runs `scripts/regen-merge.sh --check` once that script is on the tree.
  Whichever of #739 / #743 merges SECOND deletes the `[ -f … ]` guard in docs-ci.yml (one line);
  `test_the_regen_check_guard_goes_once_the_script_is_on_the_tree` fails on that tree until it does.
- **ci-fast on the merge group too** (review, G3): two PRs green alone can clash only in the group's tree;
  its base there is `merge_group.base_sha`. `EVERY_PR` now maps each such job to its `if:`. The
  pnpm store was already cached (setup-node); pytest/vitest result caches change only ordering: left out.
- **Concurrency**: a superseded PR run is cancelled; a merge group or a push to main / release is its own group (run
  id), never cancelled or queued (G7). Before, main pushes shared one group and cancelled each other.
- **ci-fast** (above). **app vitest on 6 legs** (was 4; vitest slices by path hash).
- **Docs paths a pipeline test reads**: already routed (T1291: `docs/**/*.py`, `docs/runbooks/**`, the store pages;
  `test_the_pipeline_area_covers_what_the_pipeline_tests_read` derives it). Nothing to add.
- **Not built here**: one required `ci ok` (spec: `spec-ci-ok.md`, its own PR, needs the owner's ruleset change);
  vitest slices by measured time (needs `app/tools/vitest-shards.mjs`, not lane A's: snippet below).

### Merge queue batch size (owner step: the ruleset)

From `baseline.md`: 189 groups a week, 0 red, 3.0 min median wall; ~27 PRs a day. One PR per group costs
27 × 3 min ≈ 80 queue-minutes a day, serial. Recommended: max group size 5, min 1, wait 1 min, "all entries must
pass". Bigger groups save little while groups are green, and a red group with 5 bisects slower than it saves.

## Step 2 rest (wt-t1493-a4)

- **shard_times.json regenerated** from main's push run 48500164350 (after #743/#744): 623 files, 1478 s (was 619,
  1254 s, from before #744's splits). That run, on the old times: Tests step 177-252 s, jobs 204-295 s (spread 31 %,
  slowest over 270 s); the per-shard JUnit sums were 417/280/317/464 s (40 %). The new plan puts 370 s on each.

## Step 2: vitest legs by measured time (wt-t1493-a7)

- vitest's `--shard` gives each leg the same NUMBER of files (sorted by path hash). Main's run 48503623181: 6 legs
  190-408 s (spread 53 %); summed file time per leg 148-466 s; the slowest files are 70-132 s (the system-text sweeps,
  `tools/seo/site.test.ts`, `WaterScreen.sources`), so a leg's floor is ~132 s.
- `vitest.config.ts` `sequence.sequencer` = `tools/vitest-time-sequencer.mjs` (one line in lane B's config: only the
  shard cut changes). LPT on `tools/vitest-times.json` (1091 files, 1855 s): 309 s summed on each of 6 legs. The
  partition proof and `--ran` go through the config's sequencer, unchanged. Refresh: `--write-times` (above).
- Found on #753's first CI run: report times alone put 675 small files on one leg (548 s; the others 254-327 s): each
  file costs ~1.0 s its report does not count (import, environment, collect; derived from legs of 83 and 675 files at
  equal report time). `PER_FILE = 1.0` in the cut; predicted ~303 s a leg (58 s setup + half of 491 s), 181-183 files.
  It was dequeued before merging.
- Its second run (with PER_FILE): legs 245-393 s; per-leg report sums 281-399 s against a planned 310 each: one run's
  file times move ±30 % (what shares the runner). `--write-times` now takes each file's MEAN over several runs; times
  from 3 runs (main 48503623181, PR 753's 48514722423 and 48526343503): 1092 files, 1970 s. In-sample replay of
  each run on the new cut: legs 296-341 s (spread 4-12 %), against 190-408 s on the hash cut.


- Re-cut on main after #752 (slow tier): `vitest` legs run `--project logic --project render` (6 legs), a new job
  `vitest-slow` runs `--project slow` on 2 legs (7 `*.slow.test.ts` files, 47-144 s each); both prove their own partition
  (`vitest-shards.mjs N --project …`, repeatable, also on `--ran`), both are in `app ok`'s `needs` (so `ci ok` needs
  nothing new: it reads the workflow's verdict). Pinned in `test_workflow_pins.py` (both jobs' steps, timeouts, the
  three project names). Times: the six sweep entries renamed to `.slow.test.ts`; `site.days.slow.test.ts` is an
  ESTIMATE (120 s of the old `site.test.ts` 137 s; the rest 17 s): refresh with `--write-times` after the first runs.
  Plan on those times: fast legs 6 x 398 (load; ~257 s wall with 58 s setup), slow legs 314 / 362 (~239 s wall).
