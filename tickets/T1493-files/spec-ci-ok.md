# T1493 spec: one required `ci ok` (A3b, G18; not built in A3a)

**Why not in A3a.** A job's `needs` reaches only jobs of its own workflow, so one check that covers docs-ci, app-ci,
feeds-worker-ci and pipeline-ci needs them in ONE workflow. A fifth workflow waiting on the four (polling, or
`workflow_run`, whose checks attach to the default branch, not the PR) is the fragile pattern this plan removes.
The merge touches `scripts/ci_status.py` (the release's `check_ci` reads runs by workflow name, G5) and the pins of
every CI workflow, so it is its own PR with its own review.

**Shape.** One `.github/workflows/ci.yml`:

- `on`: `pull_request` (types: the defaults + `edited`, docs-ci's today), `merge_group`, `push` to `main` and
  `release/**` with the UNION of the four areas' paths (each area's `changes` job still decides its own jobs).
- Jobs: one `changes-<area>` per area (the `changes` action, unchanged), then today's jobs prefixed
  (`docs-ledger`, `docs-commits`, `docs-ci-fast`, `app-gates`, `app-vitest`, `app-bundles`, `worker`, `pipeline-check`,
  `pipeline-tests`), each gated as now (`run` / `suites`).
- The four `ok` jobs stay, same `name:` (`docs ok`, `app ok`, `feeds worker ok`, `pipeline ok`), each needing its
  area's jobs, so branch protection keeps passing during the switch; the green-tree artifacts stay theirs (T1430).
- **`ci ok`** (last job, `if: always()`): needs the four `ok` jobs; passes only when each passed (a skipped area's
  `ok` passes, so a docs-only PR reports `ci ok` green in about a minute). It writes the gate log (step 0).
- `concurrency`: A3a's rule (PR runs cancel superseded ones; merge groups and pushes never).

**Who reads it.** `ci_paths.py`: `WORKFLOWS` → one file, `REQUIRED` gains `ci ok` (the four kept until the owner
switches). `ci_status.py` reads the `ci` workflow's run at the sha (and the queue run, G5, when step 7 lands).
`test_workflow_pins.py`: the per-workflow pins become per-area-job pins in one file.

**Owner step.** In the `main` ruleset, require `ci ok` and remove the four `… ok` names; then a follow-up PR drops
the four `ok` jobs (or keeps them as information). Until he does, every old name keeps reporting.

**Proof.** A docs-only PR shows `ci ok` green in < 2 min; a PR red in one area shows `ci ok` red naming it; the
release's `check_ci` passes on a green sha.
