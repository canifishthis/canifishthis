# T1493 lane F: step 3, CI is the authority (G18)

Spec: spec-ci-authority.md. Branch ci/T1493-ci-authority.

## What changed
- `.githooks/pre-push`: runs `before_push.py --t0 --pre-push`. `CI_OUTAGE="<reason>"` (empty refused, reason printed)
  runs the old `--changed --pre-push --no-tier`.
- `scripts/before_push.py`: `--t0` (`t0_steps`, `run_t0`, `t0_format_regex`). Steps: commit messages, check-tickets,
  fast-fail with `FAST_FAIL_ONLY` = docs-ci's `CI_FAST_STEPS` read from the workflow minus the app typecheck (conflict
  markers, bash -n, no tracked node_modules, py_compile, format pairs), `secrets_scan.py`. No lock, no gh title check,
  no vitest/pytest. Prints its seconds; over 30 s a WARNING naming the slowest step, never a failure.
- `scripts/secrets_scan.py` (new): 6 fixed patterns over the added lines of `--range` diffs or `--stdin`; names
  file:line and the pattern, never the value; git failure exits 2. The REPORT_SALT / CONFIRM_PROD pattern matches only
  a whole-line `NAME=value` (an `export` allowed): runbooks and scripts write `CONFIRM_PROD=x cmd ...` and comments,
  which would otherwise hit 280 lines of the repo.
- `scripts/before_pr.sh --enqueue`: reads `mergeStateStatus`; DIRTY refused (names `make sync`); then arms
  `gh pr merge --merge --auto --match-head-commit` at once, gate-log stage `before-pr:enqueue`. With `CI_OUTAGE` the
  old gate runs first. G8 refusals unchanged.
- Docs: AGENTS W47 (net zero lines, 450), scripts/README.md, pipeline/tests/README.md, runbooks fresh-machine and release.

## Tests (rtk proxy pytest, all green)
test_before_push.py, test_secrets_scan.py (new), test_before_pr_enqueue.py, test_before_pr.py, test_gate_proof.py,
test_workflow_pins.py, test_readmes_name_every_tool.py: 117 passed. check-tickets and check-size green.

## Measured
Dry run of `--t0` on this branch (simulated stdin): 8 s. Real push seconds: see the PR.

## Unverified
- Hook seconds on a loaded Mac; CI run of the PR; the arm path against real gh (tests use a fake gh).

## Second-review fixes (PR #770)
secrets_scan.py: R2 64-hex, `github_pat_`, `sk-ant-` added; a trailing `# comment` no longer hides a salt; `+++ ` is a
header only before a hunk; each pushed commit's added lines are scanned (`git log -p`), so add-then-remove is flagged.
Tests: negative/evasion cases (fail on the old scanner: 9 failed) and the default-path enqueue refusals, disarm-rearm
and bad-title tests.
