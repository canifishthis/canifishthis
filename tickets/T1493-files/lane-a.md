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
