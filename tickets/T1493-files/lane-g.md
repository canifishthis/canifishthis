# T1493 lane G: step 7, re-runs cut (2026-12-10)

Spec: `spec-reruns.md`. Guards met: G2 (machine-state never behind a proof), G3 (exact tree, no area globs), G4 (age,
workflow, run, same repo; old/foreign/missing runs), G5 (ci_status reads the queue run), G7 (`release/**` never skips).

## Measured (7 days from 2026-12-03 05:00 UTC; `gh run list`, `gh api .../jobs`; read only)
| number | pipeline-ci | app-ci |
|---|---|---|
| merge-queue runs | 222 (all four workflows each) | 222 |
| queue run wall, median | 2.5 min | 1.1 min |
| push-to-main runs / wall median | 125 / 6.8 min | 99 / 10.0 min |
| push shas that were also a queue-group sha | 125 of 125 | 99 of 99 |
| queue run job-minutes, median (40 newest) | 16.7 | 3.5 |
| queue runs with every suites job skipped (of 40) | 15 | 15 |
| push-to-main job-minutes, median (40 newest) | 18.3 | 36.7 |
| push-to-main runs with the suites skipped | 0 of 40 | 0 of 40 |
docs-ci / feeds-worker-ci: push 199 / 60 runs, 1.2 / 2.1 min; no suites, nothing to cut.
Read: the queue's exact-tree rule already skips the suites on 15 of 40 groups (37 %, when the PR's tree equals the
group's: one PR in the queue). Every main push is the queue's own commit and re-ran everything: ~55 job-minutes of
suites per code push that a green queue run of the same sha had just covered. The release preflight's code re-test is
`check_fresh_copy` (whole no-data tier on a clean clone); not measured in minutes here (no release log read).

## What changed
- `scripts/ci_paths.py`: `suites` also answers a push to main; `run_proof` / `tree_proof` read the run behind a proof
  (workflow file, event, green, same repo, under 24 h); `said` names workflow, run and age. `release/**` never skips.
- `.github/actions/changes/action.yml`: HEAD_SHA falls back to `github.sha` (a push to main).
- `scripts/ci_status.py`: a green finished merge-queue run at the sha stands in for a running/cancelled push run (G5).
- `pipeline/release.py`: `head_proof()`; `check_fresh_copy` runs only `test_answers_26` on a proof, all on none.
- Tests: `test_ci_suites.py` (rewritten), `test_ci_status.py`, `test_release_command.py`, `test_workflow_pins.py`.

## Unverified
- The squash-merged main commit is the queue group's own commit (125/125 shas matched, so yes by data); the push run's
  `changes` job on a real push has never run this code: first push to main after merge shows it (look for "proved this
  very tree" in the `Gate log` / `What changed` step).
- A queue group holding several PRs has no PR artifact for its tree; the push run then relies on the queue run (rule b),
  which needs the queue run's `path` field (read from `actions/workflows/<wf>/runs`); fake-tested only.
- The preflight skip was only unit-tested; no release was run (release day).
