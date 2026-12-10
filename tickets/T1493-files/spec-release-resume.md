# T1493 spec: the resumable release (plan step 6, G18)

`python -m pipeline release --staging` runs seven stages. This page says what is kept between runs, when a stage
counts as done, and what makes it run again. It builds no new store: the ledger stays the one state file.

## The state file

`data/generated/release/ledger.json` (`release.LEDGER`, machine state: never in git, never a CI proof, G2). Kept:

- `releases[<r-id>]`: each stage's done record (below), `stage_times`, `fingerprint` (the release folder by content).
- `run`: the release in flight: its remembered flags (T666 item 4) and, new, `stopped` = {stage, at, what, head, rid}:
  written when a stage stops, dropped when that stage passes. A rerun prints it first, then one line per stage it skips.
- `fast_fail`, `fresh_copy`: preflight's two slow checks, keyed as today (tree content; HEAD's tree).
- New beside it: `data/generated/release/summary.txt`, one line per stage of the latest run (`[3/7] build ok 4s: …` or
  `… STOPPED: …`), rewritten by each run; and one gate-log line per stage (`release:<stage>`, `scripts/gate_log.py`).
  The chat reads the summary; the full console output is for a failure.

## Idempotency per stage: done record, and what makes it run again

| stage | done when | runs again when |
|---|---|---|
| 1 preflight | never skipped: the instant checks read remote and machine state that moves (CI, the pushed branch, the live site, the review marks, the stage-7 inputs) and take seconds | always; `fast-fail` reruns when the tree content key moves, `fresh-copy` when a commit touches more than the release refreshes |
| 2 baseline | `baseline/<LATEST>/` holds LATEST's reach run by digest | the copy is gone or another release is LATEST |
| 3 build | `built_by_this_release`: CANDIDATE built by this ledger, nothing in `COMMITTED` committed or dirty since | a build input moved; the build's own manifest keys each build stage |
| 4 checks | `checks` recorded for the candidate (binding diff by content, `--accept-diff` by content) | the candidate changes (new r-id) |
| 5 follows | in-season: `inseason.release == rid`; re-cut: `recut.release == rid`; tests: `tests.key` (below) | see below |
| 6 promote | LATEST == rid | — |
| 7 staging | `uploaded_at` (then only the smoke), `staged_at` (then only the tags) | `--reupload`; the fingerprint moved (a stop, never a silent resend) |

**Follows tests keyed on the candidate (new).** Today they are skipped by r-id alone, so a fix committed after they
passed was never tested on the candidate. The record becomes `tests = {key, fingerprint, head, at, tiers}`: the
candidate's content fingerprint plus HEAD's tree. A rerun skips them only when the fingerprint is the same AND every
path committed since `head` is one the release refreshes itself (`release_follows.row_of`) or docs-only
(`ci_paths.docs_only`), AND the pass is under 24 h old (G4: a proof has an age). Anything else runs them again, said
with the paths that moved.

**The data tiers at the candidate (G6).** The follows run the live-data tier (`needs_*`, not slow) and, new, the
`slow` tier, both chunked, both with `RELEASE_DIR` = the candidate. `--no-follow-tests` skips the other follow tests
but never these two. The promote refuses (a stop) unless `tests.tiers` holds a PASS of both for this candidate's key.
A failure in either is named by test (`FAILED path::test` from each chunk's output), never only `rc=1`.

**Never auto-rerun (G14).** A failed follow test stops the run; nothing in it reruns a test to green.

## Preflight's new inputs check (`inputs`)

Every local input stage 7 reads, at stage 1 instead of after a 20-minute follows stage (0.12.0: `hydat_daily` was
found at the upload): the HYDAT daily folder, the gauge feeds and `clim.json`, the DFO feed folder, the run-timing
base, the basemap file the sidecar names (its bytes), sql.js's two wasm files, `gh auth status`, the rclone remote
`r2:`. A folder counts only when it holds a file (an empty HYDAT or DFO folder is a broken input, not a quiet
one). Not asked once the candidate is uploaded (a rerun then runs only the smoke or the tags). One list, `release.STAGE7_INPUTS`; a test reads `deploy/staging/upload.sh` and fails when the script names a
local input the list does not.

## fast-fail kinds (G2)

Each fast-fail step is CI-provable (reads only the tree) or machine-state (reads this Mac: data, LATEST, macOS tools).
`data: …` steps are machine-state; the others are listed by name in fast-fail.sh `MACHINE_STATE`.
`FAST_FAIL_KINDS=1 scripts/fast-fail.sh` prints `<kind><TAB><step>` for every step, runs none and exits 3 (never a pass). A later proof may
skip only `ci` steps (step 7); `test_fast_fail_kinds` pins the machine-state list.

## Not in this spec

`rollback-data` (its own PR: the refusal is G11, `app_gate` over the target's formats with the live minimum app).
