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

## Step 6's proof and the G11 rehearsal: blocked on the owner (2026-12-10)

- `release --staging` ships from `origin/release/<app.json's version>` (preflight `git_pushed`, T995) or a data-only
  branch. app.json on main is 0.12.0; `origin/release/0.12.0` (tip 7cbd7de7f, 12-09) has none of lane E's code (#751,
  #760, #762 not ancestors), so a run there proves nothing of step 6 and its upload keeps no `manifest.previous.json`
  (G11 needs #762's upload.sh). A data-only cut is refused (app commits since the last `v*` tag), and
  `--cut --dry-run` computes 0.12.0 again (no `v0.12.0` tag yet: only `v0.12.0-rc.1`).
- Needs the owner, one of: (A) cherry-pick #751/#760/#762 onto release/0.12.0 and run there; (B) `--final 0.12.0`,
  then cut 0.12.1 (his version confirm; memory's order puts 0.12.1 after T1410); (C) wait for the 0.12.1 cut as planned.
  Then the run in one go, its stage times and summary.txt against the 0.12.0 "before" above, then
  `make rollback-data GO=1`, the smoke, and the upload again to return.
