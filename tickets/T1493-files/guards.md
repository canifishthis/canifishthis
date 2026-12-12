# T1493 — Guards every plan step must honour (two independent reviews, 2026-12-09)

Two second-agent reviews (one hunting lost proofs in the code, one against industry practice) checked plan v2. Each
finding below is a rule for the step named; a step's PR quotes the rules it meets. Evidence is file:line at 2026-12-09.

## What must not be lost

1. **Steps CI never runs** (fast-fail.sh:126 conflict markers, 143 `bash -n`, 152 tracked node_modules, 161/169 shell
   tests, 173 changelog entry, 178 app-reads table, 315 test-env contract, 323 make verbs, 354 py_compile, 358 format
   pairs, 374-381 vector `--check`s, 482/490 review app). Before the hook slims or local gates go (steps 2-3), each
   fast-fail step gets a "where else it runs" entry; every one with no CI twin moves into a `ci-fast` job.
2. **Machine-state checks are not tree checks.** fast-fail.sh:361 (`--with-data` cut labels) and 404 (corpus) read
   this Mac's data without a `data:` prefix; release.py tree_key (412) counts untracked files, a git tree hash does
   not. Step 6 tags every fast-fail step CI-provable or machine-state; only CI-provable ones may be skipped by a proof.
3. **The exact-tree rule stays.** ci_paths.py:299-301 skips suites only when the merged tree is file for file one a
   run passed; areas overlap on purpose (app-ci watches pipeline files, pipeline-ci watches `app/**`). A per-shard
   skip is allowed only when that shard's input file list is unchanged, never by area globs.
4. **A proof has an age and an author.** gate_proof.py caps a proof at 24 h (installed packages change). Any proof
   CI or the release reads records age, workflow and run; an expired, foreign or missing proof fails closed (runs).
   The date-sensitive regs tier always re-runs at the release (the regs year rolls 2027-01-01).
5. **Strict CI status for prod builds** (ci_status.py:13-17, release.py:1466 `check_ci`, prod build-apk.sh) needs a
   green run at the sha: when step 7 trims main-push runs, ci_status learns to read the queue run or the proof first.
6. **The slow and `needs_*` tiers** (pipeline-ci.yml:225 leaves them out; determinism and full-build guards, AGENTS
   18-19) run at the candidate data stage; `rc` refuses without their PASS for that candidate.
7. **Release branches.** `release/**` pushes always run full CI (no tree to reuse after a cherry-pick); `make pr`
   keeps `--match-head-commit` and refuses a base with no queue unless CI is required (before_pr.sh:80, 95).
8. **`before_pr.sh` behaviours kept by `make pr`:** disarm stale auto-merge (82), pin the head sha (95), title length
   (111-119), refuse a dirty tree or a head that is not the PR's (60-65), check `mergeStateStatus`.

## Order and safety of data and builds

9. **The rc starts on the Mac.** No self-hosted runner (owner, T1144) and the worker starts only GitHub workflows, so
   GitHub cannot start a data build. `make rc` is the release run on the Mac; the rc tag stays its OUTPUT (stage 7,
   release.py:~126), with `data/<r-id>`; the cut → `release/<version>` → cherry-pick model (release.py:23-26) stays.
10. **Prod order:** the data pointer flips LAST, only when both stores are at 100 % or the data stamp's
    `min_app_version` (release.py:121-130) is met by every build in rollout. `make prod` refuses otherwise.
11. **Rollback-data refuses** when the live app's minimum data format is above the target's (release.py:1763 min-app).
12. **A7, as the owner answered (plan § 7.8):** site and worker prod by a GitHub Environment approval, once step 9
    amends A7; data prod stays on the Mac behind typed CONFIRM_PROD. Keys and the Mapbox token may live only in the
    protected `staging` / `prod` Environments, never in a PR run's reach.
13. **rc cadence:** on demand (owner) at least until the build-number counter and the heavy-job release lock exist (AGENTS 18
    release day); never dispatches the `claude` parser: parse output is an input, never rebuilt; Play closed track
    only after the owner tests internal.
14. **Never quarantined, never auto-rerun to green:** regs answers (`test_answers_26.py`), DFO wording, goldens,
    follows. The rerun-once rule applies only to the vitest RPC timeout with every test passed.
15. **Docs budgets checked on main only** (T1228 b) need a fix-forward rule: a red budget on main is fixed by the next
    docs PR, or the check runs in the queue's docs group.
16. **Inputs in R2 (step 12)** start with a per-source licence check (data split by source/licence); a source that
    may not be mirrored is in `inputs.lock` by hash only.

## How each step is built

17. **W69:** steps 2, 3, 6, 7, 9, 10, 11 touch guards, CI, deploy or release: each gets a second-agent review.
18. **A one-page spec before any custom piece:** the proof store (where, who writes, invalidation on workflow or
    dependency change, trust), the resumable release state (file, idempotency per stage), `make why-red`'s source
    (gh API job summaries / JUnit), the `merge=regen` driver (per-clone config installed by `make setup`; GitHub's
    queue does not run it, so CI regenerates and fails on a difference).
19. **Measure before building:** DORA baselines (PR lead time, deploys a week, change failure rate, time to restore),
    CI wall time and red-then-green rate first (step 0); every step's proof is a number against that baseline.
