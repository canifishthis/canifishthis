# T1493 spec: re-runs cut, by measurement (step 7, G3 G4 G5 G7 G2, G18)

**Measured first** (7 days to 2026-12-10, `gh run list/view`; numbers in `lane-g.md`). The merge queue with the
exact-tree rule (T1430) already skips the long suites on 15 of 40 sampled groups; every one of the 125 pipeline-ci and 99
app-ci push-to-main runs was at a commit the queue had just run (same sha), yet re-ran the suites: a push run costs
18.3 (pipeline) and 36.7 (app) job-minutes against 16.7 and 3.5 for a queue group (median). The release preflight's
`fresh-copy` re-runs the whole no-data tier CI ran on that commit (minutes of the Mac, heavy).

**What.** One proof rule, `scripts/ci_paths.py` `suites` (the one place that asks, G3):
- a MERGE-QUEUE group skips the long suites on a tree a green `pull_request` run passed (as T1430);
- a PUSH TO `main` skips them on that same proof, or when a green merge-queue run of the very same commit exists (G5);
- a push to `release/**` NEVER skips (G7: a cherry-pick has no PR run). A pull request, a manual run: always runs.
Guards (`check`, `gates`, `bundles`, `ok`) run in every case; only the suites jobs are skipped.

**Proof record (G4).** A proof is read from the run, never trusted by name: `{workflow, run, event, age_s}`. Good only if
the run is of the area's own workflow file, of the expected event, `conclusion == success`, of THIS repository (not a
fork), created under 24 h ago (`gate_proof.py`'s cap) and not in the future. The PR artifact `green-<area>-<tree>`
only points at the run, which is re-read. The summary line names workflow, run and age.

**Readers (G5).** `ci_status.py` (and so the release's `check_ci`, prod `--strict`): a finished green `merge_group` run at the
sha stands in when main's push run at it is running or cancelled; a RED push run still stops. No queue run: as before.

**Release preflight.** `check_fresh_copy` with a proof (a green `push` / `merge_group` pipeline-ci run at HEAD, under a day)
runs only `test_answers_26` (the regs year rolls 2027-01-01, G4 "always re-runs"); without one, the whole tier as now.
Machine-state steps (fast-fail, atlas, marks, inputs, `tree_key`) never read a proof (G2); a test pins that.

**Fails closed.** A proof that cannot be read (gh error, bad shape), is old, foreign, red, another workflow's or absent:
the suites / the whole fresh-copy RUN, with a `::warning` or a printed reason. Nothing here can make a red tree green: the
worst case is today's cost.

**Not done here.** Skipping by shard file list (G3's per-shard rule); skipping the whole push run (the guards stay);
moving fast-fail's CI-provable steps (step 6).

**Proof (number).** Push-to-main runs on a proved tree spend guard minutes only (target: median pipeline push 18.3 ->
under 6 job-min, app 36.7 -> under 8, read with `gate_report.py` a week after merge); a release preflight on a green tree
runs only machine-state steps plus `test_answers_26` (the fresh-copy stage drops to that one file; read its minutes from the release log).
