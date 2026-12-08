# T1339 — Catch before the PR what T1337's first `before_pr.sh` only found after 19 minutes
Status: DONE — 9a2b4c637 (b012/5a). Plain-node import check in fast-fail, a deploy node test the change reaches runs in the hook (2.7 s to fail), before_pr names the first failing test; mutation-proved.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1339 | Catch before the PR what T1337's first `before_pr.sh` only found after 19 minutes | DONE (b012/5a) | 9a2b4c637 | the hook step and import check failed in 2.7 s on a reintroduced extensionless import |

Found 2026-11-30 on T1337 (perf/T1337-gauge-shards). The first `scripts/before_pr.sh` ran 31 min (app suite plus pipeline tier) and failed on ONE chunk, `pipeline/tests/test_trout_vectors.py::test_the_staging_side_scenario_reaches_test_release_and_writes_test_only` (chunk 103, 8 s): it runs `node --test deploy/staging/test-updates.test.mjs`, which loads `deploy/staging/data-worker.js` under plain node, and the worker had gained `import ... "app/packages/core/src/gaugeShards"` (no extension: node cannot resolve a TypeScript import). The pre-push hook had passed the same change in 179 s ("CHANGED AREAS (--changed): 12 steps"): it did not reach that test. Fixing it cost a second 19-minute run.

Why the cheap tiers missed it: the changed path `deploy/staging/data-worker.js` has no entry that selects a test which loads it under node. `app/tools/data-worker.test.ts` (vitest) bundles TS imports happily; only the Python-wrapped node test shows what plain node does, and it sits in the full pipeline tier.

Work:
1. A cheap check in `scripts/fast-fail.sh` (rule 20a: a late failure gets its check in the same change): `node --check`-style load of every plain-JS worker module under `deploy/` (`node -e "import('<file>')"`, a minute at most) so an import plain node cannot resolve fails in seconds. Comment names this ticket.
2. The pre-push hook's changed-area rule (`scripts/ci_paths.py` / `scripts/before_push.py`): a change under `deploy/staging/*.js|mjs` or `app/packages/core/src/` imported by one selects `deploy/staging/test-updates.test.mjs` (and the vitest `app/tools/data-worker.test.ts`) so the hook runs them. Prove it: re-introduce the extensionless import on a scratch branch, the hook must fail in under a minute.
3. `before_pr.sh` itself: when the tier fails in a chunk of seconds, print the failing test and its one-line command at the top of its FAIL line, so a rerun of only that test is the next step (it printed only log paths); and run `--changed` hook steps first so cheap failures come before the 18-minute tier.
4. Review the deploy-worker modules for the same blind spot: any other `deploy/**` plain-JS file importing outside `deploy/`.

Also seen on T1337 (not failures, cost time): a fresh worktree has no `.venv` or `app/workers/feeds/.run-token` (the feeds parity suite and `deploy/staging/feeds.sh` fail until linked; `deploy/lib/build-links.sh` prints the `ln -s`: the worktree setup should run it); and rclone's mixed `--include/--exclude` order is indeterminate (the old upload.sh let clim.json through; T1337 moved to `--filter`): a `bash -n`-level check cannot see it, so `fast-fail.sh` could run `rclone lsf` over a fixture dir with each upload script's filter flags.
Depends: none. Size: S. Owner: none.

Acceptance: items 1-3 built, each with a test or a run that failed before and passes after; item 4's review written here (the worktree part is done by T1112).

## Built (b012/5a)
1. `scripts/check-plain-imports.mjs` resolves every relative import of each tracked `.js`/`.mjs` under deploy/ and of the files those reach, as node does (the file exactly as written); `scripts/fast-fail.sh` runs it (0.2 s). `pipeline/tests/test_t1339_catch_before_the_pr.py`.
2. `scripts/related_tests.py` (`node_tests_reaching`): a changed file a `deploy/**/*.test.mjs` imports, at any depth (data-worker.js, or core's gaugeShards.ts), selects that node test and the pytest file naming it (test_trout_vectors.py); `scripts/before_push.py` runs `check-plain-imports` + `node --test <them>` as its own step (`NODE_RELATED`). Proof (2026-12-07, throwaway local branch, never pushed, since deleted): data-worker.js's import rewritten without `.ts`; the hook's plan (`before_push.plan(tier=False, ...)`, as `--changed --no-tier`) held the step "the pipeline's deploy plain-node tests" and it failed with `data-worker.js:12 imports "../../app/packages/core/src/gaugeShards", which plain node cannot resolve` in 2.7 s wall (planning included).
3. `scripts/first_failure.py` names the first failing test of a suite log and its rerun command, on `before_pr.sh`'s FAIL line; the hook's `--changed` steps run among before_pr's guards, before the suites.
4. Review of deploy/ plain-JS files that import outside deploy/: ONE, `deploy/staging/data-worker.js` -> `app/packages/core/src/gaugeShards.ts` (now with its `.ts` extension, resolved by the new check and covered by item 2). `deploy/lib/worker-shape.mjs`, `deploy/prod/feeds-placeholder/worker.js` and every other deploy .js/.mjs import only node: builtins or each other. No other blind spot.
