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
