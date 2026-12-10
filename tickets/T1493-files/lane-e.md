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
  In a fresh worktree it names four missing inputs in under a second; 0.12.0 found the first after ~36 min of
  stages (run 3: preflight 13 s + checks + follows 1297 s). `test_release_inputs.py` reads upload.sh: a new local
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
