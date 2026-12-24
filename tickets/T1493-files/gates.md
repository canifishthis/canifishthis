# T1493 — Every gate today (audit 2026-12-09)

What each gate runs and proves, and what the plan does with it (plan.md § 4 steps). Times from T1493 "Measured".


| # | Stage | Runs | Time | Proves that nothing else does | Verdict |
|---|---|---|---|---|---|
| 1 | `commit-msg` hook | commitlint on the message | <1 s | nothing (CI `commits` job checks the same) | keep (instant, local feedback) |
| 2 | `pre-push` hook (`before_push.py --changed --no-tier`) | CI's pipeline steps + tests the change reaches + ticket guard | ~9 min on #729 | nothing: a subset of 3 and 4 | merge into `make check`; hook becomes the 30 s lint/ticket subset |
| 3 | `before_pr.sh` (full) | changed-area steps again, then whole vitest + pipeline no-data tier | 656 s PASS / 715 s FAIL | nothing CI does not also run; it is a local copy of CI | merge into PR CI; keep as optional `make check` |
| 4 | `before_pr.sh` docs-only | docs checks | 16 s | nothing (docs-ci) | merge into `make check` |
| 5 | PR CI: `app-ci` (changes, gates, vitest, bundles, ok) | app gates, vitest, bundle build | ? (≤25 min timeouts) | the authority for app code | **keep: the one authority**, add caching |
| 6 | PR CI: `pipeline-ci` (changes, check, tests sharded) | pipeline steps, no-data tier, path scanners | ? (≤30 min) | the authority for pipeline code | **keep**, add caching |
| 7 | PR CI: `docs-ci` (ledger, commits) | ticket ledger, Conventional Commits, title ≤100 | ? (≤8 min) | ticket ledger integrity | **keep** |
| 8 | PR CI: `feeds-worker-ci` | worker tests | ? (≤15 min) | the worker (`REPORT_SALT`) | **keep** |
| 9 | `mutation.yml` (PR with the label `mutation report`, report-only) | mutation report, 900 s budget | ~15 min, not required | test strength | keep, report-only; nightly-able |
| 10 | merge queue (`merge_group` on 5-8) | the same jobs on the merged result | same as 5-8 | main stays green after a merge | **keep**; it makes 3 redundant |
| 11 | push to `main` / `release/**` (5-8 again, path-filtered) | the same jobs on the merge commit | same as 5-8 | nothing the queue did not (same tree) | cut: skip when the tree already passed the queue |
| 12 | release stage 1 preflight: instant checks + `fast-fail.sh` (43 steps) + fresh-copy test run | checks + no-data tier in a temp clone | min-~15 min | inputs on this machine (`data:` steps), a clean clone builds | keep the `data:` and input checks; cut the code re-tests (tree passed CI) |
| 13 | release follows stage (`*.release.test.ts`) | release tests on the candidate | 1297 s (12-09) | the candidate data against the app | keep; key by candidate hash so a rerun skips |
| 14 | release goldens / fixtures re-cut | fixtures on the candidate | ? | data goldens | **keep** (risk list) |
| 15 | `site-all.sh` smoke | the live staging site | ? | SEO titles, the uploaded site | keep; its refusals (dup titles) move into stage 13 |
| 16 | `release-gate.sh` | R8 release APK walked on the emulator | ≤90 min | device: crash/ANR on a real release build | **keep** (only device proof) |
| 17 | `build-apk.sh` / `build-ios-testflight.sh` prechecks | rc tag, changelog, keystore, token, 16 KB alignment | ? | store-bound artefact shape | keep; tag/changelog checks move to the tag step |
| 18 | `feeds-hydat`, `feeds-runtiming`, `store-shots` | dispatch-only jobs (started by the worker) | — | feeds data / screenshots | keep (not gates) |

Today one code change passes 2 → 3 → 5-8 → 10 → 11 → 12 → 13 → 16 → 17: the same suites run 4-5 times.

## Facts from the folded tickets the gates must answer

- A docs-only PR can break a pipeline test: paths a pipeline test reads (`tickets/archive/**`) route to the pipeline tier (T1144).
- The first push checks only the head commit subject; the PR title (with ` (#NNN)`, ≤100) is first checked by CI (T1144).
- Runner shortage on the org: 2 running, 32 waiting at worst; no cap on queued runs today (T1144).
- `pytest-xdist` in requirements.txt changes the stage-key hash: a venv reinstall reruns reach and deliver (T1144).
- build-coho in pre-push needs `<worktree>/.venv`; it should take `PIPELINE_PY` (T1144, T1463).
- Generated files (`style.sha256`, `composed.json`) conflict across lanes: a `merge=regen` driver or merge-main.sh (T1463).
- Size budgets differ between macOS zlib and CI (~1 KB on the 320 KiB gauge chart): measure where enforced (T1463).
- `gradle-memory.test.ts` temp dir races testbed-static: `--basetemp` and a per-worktree lock (T1463).
- vitest `onTaskUpdate` RPC timeout with every test passed: rerun once, not FAIL (T1463, T1432).
- `before_pr --enqueue` prints "enqueued" on a conflicting PR (auto-merge only armed): check `mergeStateStatus` first (T1432).
- When main moves during PR CI the merge group reruns every app shard: rerun only shards whose paths changed (T1432).
- The green-mark lookup in `ci_paths.py` does not check which workflow uploaded the artifact (T1432).
- Flakes beyond the two in T1493: heavy.sh timing step in fast-fail, `chart.render.test.tsx` fixed wait, review-closed-areas fork crash, review-tool data tests' memory (T1300, T1265).
- Release follows ~48 min clean; 6 pins stopped 0.10.0; rehearsal gives up when a fixture re-cut fails; the data tier reports `rc=1` with no test name (T1135).
- Built already: `pytest-chunked.sh --jobs N`, the fresh-copy `passed` cache, review-tool tests out unless `--with-review` (T1409).
- Release preflight `basemap` check with `--accept-basemap <id>` is built (T1448): it is a preflight stop.
- A fresh worktree lacks `.env`, `.run-token`, the debug keystore and `cache/`; ~115 old worktrees under /private/tmp, ~1 GB each (T1327).
- A full build needs 36 GB of `data/source`; a GitHub runner has ~14 GB of disk (T1388).
- The mutation TS run on GitHub runners was never verified (T1041).
