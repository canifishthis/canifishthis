# T1493 lane E: notes (step 6, the release resumable, quiet and honest)

Lane E owns `pipeline/release.py`, `pipeline/release_follows.py`, their tests, `fast-fail.sh`'s kinds, the
`rollback-data` verb and `deploy/*/rollback.sh`. Spec: `spec-release-resume.md` (G18). Each PR's proof is a number
against `baseline.md` (G19) or, where the baseline has no row, against the 0.12.0 staging ledger (below).

## The 0.12.0 staging release, from its ledger (the "before")

Five runs of `release --staging` for r-5fdc1a49235d (ledger `stage_times`): (1) preflight 644 s, stopped (goldens
read LATEST); (2) checks stopped (the binding diff); (3) follows 1297 s, then staging stopped at once:
`hydat_daily` missing, found by upload.sh's first line; (4) upload 199 s + smoke 51 s, then the stage stopped;
(5) preflight 773 s stopped, then the run that finished. Step 6's proof is the next staging release in one run.

## E1: preflight inputs, G2 kinds

- `release.STAGE7_INPUTS` + `check_inputs` (preflight row `inputs`): HYDAT daily, the gauge feeds and clim.json,
  the DFO feed folder, sql.js's two wasm files, the basemap file at the sidecar's bytes, `gh auth`, rclone `r2:`.
  In a fresh worktree it names four missing inputs in under a second; 0.12.0 found the first after 1321 s of
  stages (run 3: preflight 13 s, checks 10 s, follows 1297 s). PR #751. `test_release_inputs.py` reads upload.sh: a new local
  input there without a preflight row fails (mutation-checked: dropping the HYDAT row fails it).
- The run-timing base is left to stage 7 (`staging_prechecks`): the build writes it, so preflight would stop a
  first build wrongly.
- fast-fail kinds (G2): 43 steps, 9 machine-state (6 `data:` + 3 named in `MACHINE_STATE`), 34 CI-provable.
  `FAST_FAIL_KINDS=1` lists them and runs none. Lane A's note said step 6 would give the corpus step a `data:`
  prefix; not done: the prefix also stops the step running outside the data release, which G2 does not ask. The
  tag says what it is; step 7's skip reads the tag.
- `release.tree_key` is documented as a machine-state key (it counts untracked files).
- Review (sonnet, one round): fixed: `FAST_FAIL_KINDS` exits 3, and the release clears it and `FAST_FAIL_SELFTEST`
  (an inherited one would have read as a pass); the inputs check is not asked on a rerun after the upload; a
  vacuous test assertion. Left, said: six `ci` steps run tests with `--with-data` (smoke set, silent skips, curated
  writer, mini chain, test-env contract, make verbs); nothing found reads local state, but their `ci` tag rests on
  those tests staying tree-only. Step 7 should re-read them before any proof skips them.

## E2: resume, summary lines, follows keyed on the candidate, G6 tiers

- `run.stopped` (stage, at, what, head, rid) is written on a stop and dropped once that stage passes; a rerun opens
  with "resuming: the last run stopped at …". `summary.txt` beside the ledger: one line per stage of the latest run
  (9 lines on a stop at stage 7). One gate-log line per stage, `release:<stage>`, written once at the run's end (one
  `du`, not seven); never this Mac's log under pytest.
- The follows tests' pass: `{fingerprint, head, at, scope, tiers}`; it stands only for the same content, under 24 h,
  with nothing moved since but docs-only paths or the release's own refreshed paths. Before: the r-id alone, so a fix
  committed after the pass (0.12.0 runs 4-5) never ran on the candidate.
- G6: `pipeline slow tier` (`pytest-chunked.sh -- -m slow`, heavy.sh) runs beside the data tier, both even under
  `--no-follow-tests`; the promote refuses without both. Not measured here: the slow tier's wall on real data
  (97 chunks; it runs in parallel with the app suite, so it adds to follows only past the app suite's ~20 min).
- Quiet: a passing check prints one line; a failed one its last 60 lines. The chunked tiers are named by test from
  each chunk's `FAILED`/`ERROR` summary line.
- Review (sonnet): fixed: an uncommitted or untracked code change at the same HEAD now reruns them; alone
  (`--no-follow-tests`) the data tier deselects nothing; a hand edit of a golden page, the oracle or a pins file is
  never exempt (G14); a chunk killed before its summary still adds an `rc=` line; a future-dated pass fails closed;
  an interrupt records `run.stopped`; the stop after the promote no longer says "LATEST was not moved". Left: a
  pass records no author beyond the Mac's ledger (machine state, G2).

## E3: pins, the site's refusals before the upload, the changelog window, rollback-data (G11)

- `make pins` lists every release pin (kind, value, the tests that read it; `pins.mjs --list`, changes nothing);
  `make pins RECUT=1` re-cuts them on LATEST. The data tier's failing tests are named since E2.
- The site's refusals before the upload: the follows stage runs `deploy/staging/site-all.sh --build-only --release
  <candidate>` (steps 1-3, no deploy; a dirty app/ is said, not refused). 0.12.0's duplicate titles were refused
  only by the site deploy after the promote. On the live release here: see "SEO proof" below. After the release,
  `site-all.sh --relink` deploys the pages already built.
- Changelog: `release_version.changelog_window` keeps the newest 2 versions; the cut moves each older one, whole, to
  `docs/archive/changelog/<version>.md`. Run once: CHANGELOG.md 1074 -> 530 lines; 0.10.0 (361) and 0.9.0 (186)
  archived, every entry line kept (checked).
- rollback-data (G11): `pipeline.deliver.release.rollback_gate` refuses a target any app at the live floor
  (`minAppVersion`) through the newest recorded app cannot read; asked by deploy/prod/rollback.sh before its flip
  (prod and the `--bucket` rehearsal). The staging upload now keeps `release/manifest.previous.json` and spares the
  previous release's keys in its clear (as prod does), so staging can roll back by pointer. `make rollback-data`
  = the staging dry run; `GO=1` does it; prod only prints the owner's command (A7). Only the pointer moves: run
  timing (runtiming/), the in-season feeds, test/ and map-assets/v1 are not rolled back (said by the make verb and
  rollback.sh).
- Rehearsal today (read only): `make rollback-data` on staging refuses with "no release/manifest.previous.json":
  no staging upload has kept one yet. The gate on the local releases: r-5fdc1a49235d -> r-cb33c6f1a341 and ->
  r-e22b659c4c63 both pass (0.12.0 reads their formats). NOT verified: a real staging flip. It needs the next
  staging upload (it keeps the pointer), then `make rollback-data GO=1`, the smoke, and the upload again to return.
- SEO proof (2026-12-10): `site-all.sh --build-only --release r-5fdc1a49235d` (the live 0.12.0 data) rc 0 in 1216 s
  wall: 20509 pages (19777 waters), "passed every refusal; nothing deployed". The refusals now run before the
  upload, not after the promote. Cost: about 20 min in the follows stage (under heavy.sh, beside the other lanes);
  `site-all.sh --relink` afterwards then skips the rebuild.

## T1519: not reproduced on main; findings in `tickets/T1519-data-tier-closure-keyerror-thompson.md`

## Step 6's proof on staging: run 1, stopped at follows (2026-12-10)

- Owner pick A (relayed by the coordinator): #751, #760, #762 cherry-picked onto release/0.12.0 by #769 (36749ff06),
  with `scripts/gate_log.py` (fast-fail calls it), a scripts/README line, Makefile `pins` + `rollback-data` only, and
  the T1493 ticket as its ledger row (the docs-tree budget). Gate PASS 718 s; Sonnet review: no blocking issues.
- `release --staging` from the main checkout on 36749ff06, one run, 12:01-12:48 (47 min wall). `summary.txt`:
  preflight ok 444 s (fast-fail + fresh copy); baseline 0 s; build 5 s (r-5fdc1a49235d, already LATEST: no data
  change on the branch); checks 10 s; follows STOPPED 2362 s. Before (0.12.0, 5 runs): preflight 644/773 s stops,
  follows 1297 s, the upload's missing input found after 1321 s of stages. This time every follows failure was listed
  at once, by test, and the stop was recorded (`run.stopped`); the resume was not exercised.
- The 7 failures. The app suite passed all 11886 tests but vitest threw "Timeout calling onTaskUpdate" under the
  load of the tiers beside it. That is the load error main fixed with the worker cap (4ec8b496a), which is not on
  release/0.12.0. The G6 slow tier, run on a release for the first time, failed 5 tests on r-5fdc1a49235d:
  `test_no_slivers` (3 strips inside B.C. read as outside), `test_sidecars_agree` (split `sheldens_creek__spur_19_…`
  is not in the branch's cuts.json), `test_tile_mvt_ids` (no stream features in z13/1311/2807), `test_tiles` (the
  archive's section handles are deb54c0d… while the sidecar names d196885c…) and `test_unnamed_trib_sweep`. Cause not found. The atlas
  (12-09 05:18) and the reach run (05:30) are older than the release folder (09:40), so no later rebuild shows; the
  sheldens cut is in cuts.json on both main and the branch, but not as the point the sidecar resolves. These are first
  readings of a tier no release ran before. For the owner and coordinator: whether 0.12.0's artifacts are wrong or
  the slow tests are stale.
- Not done, so not verified: the upload (so no `manifest.previous.json`), the G11 rollback (`make rollback-data
  GO=1`), its smoke and the return upload. Even after a pass, this release is already on staging: stage 7 says
  "already on staging; --reupload", and a reupload of the same r-id rehearses only a rollback to itself.
- The main checkout is back on main. The ledger keeps the stop for r-5fdc1a49235d.

## Step 6's proof, run 1: the 5 slow-tier failures read (lane K, 2026-12-10)

- How the slow tier reads data: `pipeline/tests/under_test.py` takes the atlas, bundle, reach run and tiles from
  `data/generated` (`GENERATED`), not from `RELEASE_DIR`; only `release()` follows `RELEASE_DIR`. On this machine
  they are the release's own build: atlas `data/generated/atlas/full` (12-09 05:15-05:17, handles d196885c, = every
  manifest file's `section_handles`), bundle `data/generated/bundle/bundle.sqlite` (12-09 09:38, reach 04effcc4 =
  manifest `bundle.reach_digest`), reach run `data/generated/reaches/full` (05:27), tiles `data/generated/tiles`
  (05:46, tile_version deb54c0d…, = `data/release/tiles/deb54c0d7e11b146.16c39578ec8b/`), WMU source sha256 55abec6a
  (= the atlas's recorded input). No input was older or newer than the release.
- The 5 tests run alone (`-m slow`, heavy.sh, RELEASE_DIR=r-5fdc1a49235d) fail the same way on origin/main and on
  release/0.12.0 (36749ff06); the code under them does not differ between the two.

| test | verdict | evidence | fix (not built) |
|---|---|---|---|
| `test_no_slivers::test_no_strip_inside_bc_reads_as_outside` | (c), shipped as (a) | 356251607:0 (5.5 m, upper bound "Region 3 – Region 5 boundary"), 360559326:1436 (5.1 m, "Region 5 – Region 6") and 356400308:0 (7.4 m, 1.3 m in from the outline): no region in `in_areas`, `out_of_bc` True, in the bundle's `outside_bc`. A region holds a line piece only with more than `SLIVER_M` (5 m) inside it (`registry/regions.py:256`, `border._edge_member`); a 5-7 m piece across a region line has under 5 m on each side, so `border.mark_regionless` (border.py:210) stamps it outside B.C. | A piece inside the outline that no region holds goes to the region holding most of it (or both), never regionless; then an atlas rebuild. Angler: three unnamed 5-7 m bits of creek (Region 3/5 line, Region 5/6 line, one by the border) read "outside B.C.", no rules, on a tap. |
| `test_sidecars_agree` | (c), tool only | The build adds `waters/tidal_limits.json` `cut` rows as curated cuts (`atlas/build.py:1024-1032`; Sheldens Creek since 998b4e6ab, San Juan side channel); `atlas/sidecars.py:200,231` hand `enrich_resolved` only `cuts.json`, so it refuses the tidal cut (sidecars.py:105). The build's own `splits.resolved.json` is right (`source: curated`). | Give the sidecar the same defs as the build (`cuts.json` + `tidal.cut_defs`), one shared function. No angler impact: the label-only tool refuses loudly. |
| `test_tile_mvt_ids` (archive) | (b) | `pmtiles show`: max zoom 12 since T1438 (9b5239fef); the test still asks for z13/1311/2807. | Ask z12/655/1403 (the same place). |
| `test_tiles` (archive version) | (b) | T1446 (c88ac020b) made the version `<tile_keys16>.<build12>` (`deliver/tiles/version.py:4,107`); the test still wants the handles prefix. Release folder holds archive + `bc_outside.geojson`. | Compare with `side["tile_keys"]`. |
| `test_unnamed_trib_sweep` | (b) | Pinned to the 11-20 bundle (handles 4ae7b629); now unexplained 0, by_rule {}, every mu_group 0/0/0 (summer closure stamped_not_member 3 → 0). | `python -m pipeline.tools.audit.unnamed_trib_sweep --write-result` through heavy.sh; note the moves in T57. |
