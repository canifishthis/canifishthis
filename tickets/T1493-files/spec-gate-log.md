# T1493 spec: the gate log and the weekly table (plan step 0, G18, G19)

Two small standard-library scripts. They measure; they gate nothing, skip nothing and prove nothing.

## `scripts/gate_log.py`: one JSONL line per gate or CI job

- **Who writes.** On the Mac: `before_pr.sh` (docs and full), the pre-push hook (`before_push.py --pre-push`) and
  `fast-fail.sh`, each once at its end, PASS or FAIL. In CI: the last step of each workflow's `ok` job
  (`gate_log.py ci-run`, `if: always()`) writes one line per job of the run attempt, from the Actions API
  (`actions: read`), plus one line for the run's wall (created → verdict).
- **Where.** Mac: `~/.cache/canifishthis/gate-log.jsonl` (`GATE_LOG=<file>` moves it; `GATE_LOG=` empty turns it off,
  as the tests' stand-ins do). CI: `$RUNNER_TEMP/gate-log.jsonl`, uploaded as the artifact
  `gate-log-<area>-<run id>-<attempt>` (90 days), and the same rows as a table on the run's summary page
  (`$GITHUB_STEP_SUMMARY`).
- **The line.** `ts` (UTC), `stage` (`before-pr:full`, `pre-push`, `fast-fail`, `ci:<area>:<job>`, `ci:<area>:run`),
  `where` (`mac` | `ci`), `tree` (HEAD's tree hash; prefixed `dirty:` when the working tree is not clean), `sha`,
  `branch`, `seconds`, `result` (`PASS` | `FAIL` | `CANCELLED` | `SKIPPED`), `rerun` (Mac: an earlier line has the same
  stage and tree; CI: the run attempt is above 1), `free_gb` (the repo's disk), `tmpdir_gb` (`du` of `$TMPDIR`, 20 s
  cap, `null` past it; CI: `null`, a runner is fresh), `detail` (free text: what ran, rc by rc), `timings` (where this
  gate's per-test times were kept: a file under `~/.cache/canifishthis/gate-timings/`, or a CI artifact name).
- **Per-test times.** pipeline-ci's shards write `--junitxml`, app-ci's shards keep vitest's JSON reporter; each shard
  uploads it as `timings-<area>-<shard>-<run id>` (30 days) and prints its 15 slowest tests to its job summary
  (`gate_log.py slowest`). On the Mac, `before_pr.sh` keeps the app suite's vitest JSON and the tier's `--durations`
  block. Step 2 balances shards from these.
- **Failure.** A line that cannot be written is said (`gate-log: WARNING …`, a `::warning` in CI) and the gate's own
  verdict stands: measuring never turns a PASS red or a FAIL green.
- **Trust.** Nothing reads a line as a proof (G4): the table is information for the owner and for later steps.

## `scripts/gate_report.py`: the weekly table

`python3 scripts/gate_report.py [--days 7] [--out FILE]` prints one markdown page from the Mac's
`gate-history.tsv` and `gate-log.jsonl`, `gh run list`, `gh pr list` and the repo's tags. Run weekly by hand (or by
`make` once step 5 adds it); never a GitHub schedule (owner rule). Each number names its source and definition:

| number | definition |
|---|---|
| PR lead time | PR opened → merged, median and p90 (DORA's commit → deploy is longer; ours stops at main) |
| deploys a week | `v*-rc.N` tags (staging + internal) and `v*` tags without `-rc` (prod) |
| change failure rate | rc tags superseded by a later rc of the same version, over rc tags |
| time to restore | a red main-push or merge-group run → the next green run of that workflow on main, median |
| red-then-green | gh: a run that passed on attempt > 1; Mac: a full gate FAIL then PASS on the same branch within 60 min |
| CI wall | per PR head: created → last workflow done, all workflows; median, p90; docs-only PRs alone |
| shard spread | (slowest − fastest) / slowest over each sharded job, median of the window's PR runs |
| gate hours a day | the Mac's gate-history.tsv seconds summed per day |

The first table is `baseline.md`; every later step's proof is a number against it (G19).
