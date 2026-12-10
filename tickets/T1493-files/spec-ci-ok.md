# T1493 spec: one required `ci ok` (A3b, G18)

**What.** One check, `ci ok`, green only when all four CI workflows (docs, app, feeds worker, pipeline) passed on the
commit; the owner then requires it alone in the `main` ruleset. It must report on a docs-only PR too (every area's
jobs skipped: each `… ok` passes, so `ci ok` passes).

**Shape (revised 2026-12-10).** A commit STATUS named `ci ok`, posted by a small workflow, `.github/workflows/ci-ok.yml`:

- `on: workflow_run` (types `completed`) of the four workflows by name. Each completion runs one ~10 s job that reads
  the four workflows' newest runs at that run's `head_sha` and `event` (`GET actions/runs?head_sha=&event=`) and posts
  the status to that sha (`POST statuses/{sha}`, `statuses: write`): `failure` when one finished red (naming it, the
  link its run), `pending` while one has not finished or not started, `success` when all four are green.
- Only for `pull_request` and `merge_group` runs (what the ruleset and the queue read); a push to main gets none.
- `concurrency: ci-ok-<sha>`, never cancelling the running one: evaluations of one sha run one at a time and the last
  one queued reads the final state (a pending one queued behind it is replaced by a newer one, which reads fresher state).
- A workflow re-run finishes again, so `ci ok` follows it (red to green after a re-run of the red job).
- The logic is `scripts/ci_ok.py` (standard library; tests: `pipeline/tests/test_ci_ok.py`), pinned to
  `ci_paths.WORKFLOWS` (the four files) and to the four workflows' `name:` (`test_workflow_pins.py`).

**Why not one merged workflow (this spec's first shape).** A job's `needs` reaches only its own workflow, so the first
shape merged the four into one `ci.yml`. That moves ~20 readers of the four files (ci_status.py and the release's
`check_ci`, fast-fail.sh, test-env.sh, before_push.py, tiers.py, ten test files), and every `pull_request: edited`
(docs-ci's, for the title check) would re-run the whole CI. The first shape rejected `workflow_run` because its CHECK
runs attach to the default branch; a commit STATUS is posted to the sha named, so that objection does not apply. Not
polling either: a waiting job would hold a runner for the whole CI, and runner queueing is this repo's wall (baseline.md).

**Fails closed.** No status is "expected": the ruleset blocks. A workflow that never starts (a YAML error), a run the
API cannot read, or a post that fails leaves `ci ok` pending or absent, never green. The script exits 1 when it cannot
read or post, so the `ci ok` workflow's own run shows red.

**Safety.** `workflow_run` runs `main`'s copy of `ci-ok.yml` and checks out `main` (two files, sparse), never the PR's
code, so the write token never meets PR code. No event field reaches a shell line except through `env`.

**Who reads it.** Nothing else changes: the four `… ok` checks, their workflows, ci_status.py, the gate log.

**Owner step.** Once `ci-ok.yml` is on `main`: in the `main` ruleset require `ci ok` (status checks: any source, or
GitHub Actions) and remove the four `… ok` names. The four keep reporting either way.

**Proof.** A docs-only PR shows `ci ok` green in < 2 min after its last workflow (baseline: 1.2 min median docs-only
wall); a PR red in one area shows `ci ok` failure naming it; a merge group gets `ci ok` on its sha.
