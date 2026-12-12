# T1493 — The CI/CD tickets folded in (owner 2026-12-09: "kill all other cicd tickets and combine them")

Each ticket below is DROPPED "folded into T1493". Its open work is the named plan step (plan.md § 4); its text stays in
the archive. Owner decisions recorded in them still hold and are listed at the end.

## Folded wholly

| Ticket | What it held that is still open | Plan step |
|---|---|---|
| T1416 speed audit, PR time | "over 20 min: put the next fix to the owner" | 3, 7 |
| T1432 PR cycle, next improvements | hook 6.5-12 min, before_pr rerun, shard balance, queue 5-6 min, main-push rerun, green-mark lookup, `--enqueue` on a conflicted PR, hook while device jobs run, queue reruns all shards | 2, 3, 7 |
| T1041 red CI stops costing hours | slug flip, queue rule, ledger `--merge`, mutation on runners unverified, ssh keepalive (owner line moved) | 1, 2, 7, 12 |
| T1144 CI on the new org, workflow clean-up | delete bloat, shards, drop the main push run, queue skips unchanged areas, one required check, first-push title, build-coho PIPELINE_PY | 2, 3, 7 |
| T1463 fewer conflicts across lanes | regen merge driver, one-writer tickets, no stacked PRs, push lock, racing tests, size budgets measured where enforced | 1, 5 |
| T1300 flaky tests at the 0.10.0 cut | A info-depth shell, B review-closed-areas fork crash, C heavy.sh timing, D chart.render wait, E load | 1 |
| T1265 review-tool data tests fork crash + memory | fork crash, fixtures' atlas caches, CI fetching blobs | 1 |
| T1409 faster rehearsal | before/after rehearsal wall time (all 4 steps built) | 6 (proof) |
| T1135 release-backed pins before merge | one command lists all pins; before_pr warns on an answers diff; re-cut by one command; follows 48 → ~21 min | 6 |
| T1174 vitest 3 → 4 | gaugeChart.bundle ERR_MODULE_NOT_FOUND, tier green, time recorded | 12 |
| T1388 prove the full build without building on GitHub | the Mac builds and posts a signed stamp; owner picks a shape (moved to plan Q6) | Q6, 12 |
| T1133 release builds as workflow artifacts | plan page, then web/worker/Android on tag, then iOS; protected env | 8, 9 |
| T1170 pinned MapLibre Android lib as a stored build | key by pin, GitHub Release asset, checksum in repo | 8 (check it still applies: phone is Mapbox only, T1433) |
| T1160 agents' GitHub identity, CI secret hygiene | identity, secrets to environments, actions pinned by SHA, zizmor/actionlint, `v*` tag ruleset (owner line moved) | 10 |
| T1193 scripts and repo usability | Makefile PRs 4-6, index pages | 5 |
| T1228 two markdown budgets conflict | "(b) checked on main only" | 5 |
| T1308 tickets get their own line budget | split ticket lines from docs budget | 5 |
| T1410 faster atlas and deliver | design look, then the owner's pick (audit2.md); after CI/CD, before 0.12.1 | 13 |
| T1490 changelog keeps the newest two | `changelog_with` archive + test | 6 |

## Folded in part (the ticket stays open for the rest)

| Ticket | Part that moves here | Stays |
|---|---|---|
| T1327 release on fewer credits | E: fewer gate stops, reuse fast-fail pass by tree | A-D, F |
| T1165 three trains | web-only release path, build-time flags, data-floor check in CI | train strategy, OTA |
| T1159 before the cut | `release --cut` refuses on open owner lines | owner pack, runbook |
| T1163 iPhone TestFlight check | the built plist checked by the script | the owner's 12 steps |
| T1131 store pictures by workflow | the Linux render proof | the shots' content |
| T1141 Dependabot / CodeQL | dependabot.yml, policy line, first CodeQL results | — (with T1160 into step 11) |
| T1387 secrets in one cloud store | new Mac / restart in one step (`make setup`) | the store choice |
| T404 / T240 prod switch, launch list | workflow production option, PROD_R2 secrets, tag rules | prod stays the owner's (A7) |

Kept apart: T1453, T1454, T1456 (flake fixes in flight: finish them), T1455 (test path constants), T1448 (in review), and the store/compliance tickets.

## Owner decisions that still hold

- T1416 (12-04): "C. B + lighter merge queue". T1041: local checks "Both"; mutation "Report only"; "Merge queue".
- T1144 (11-25): "Yes, the recommended set"; shards "Measure shards, then decide"; **no self-hosted runner on the Mac**;
  "Check the commit subject on push".
- T1165: web production "Automatic for web-only changes"; "Yes to all four" (T1165, T1159, T1133 first steps, T1170).
- T1228: "(b) Checked on main only". T1409: "we dont need to test curation review app always". T1193: "A Makefile".
- T1388: "exploration of concept first". T1133: CONFIRM_PROD stays the owner's. Standing: **no GitHub schedules** (the
  worker starts workflows); heavy jobs through heavy.sh; 0.12.0 never goes to prod.

## Audit 2026-12-11 (0.12.1 lane B): each named item against main 4bef547fc

Done = on main with evidence; Left = the T1493 step that owns it (nothing here was loosened; T1493's own waves merged as #745, #755-#761).

| Ticket item | Verdict | Evidence / owner |
|---|---|---|
| T1300 A info-depth shell | Done (rate unproven at CI) | 5583d3a77 (a wait also waits for React's scheduled work: 10 of 224 loaded runs failed before, 0 of 168 after); test line 221 waits on "Checking". Seen once more at the 0.12.0 preflight (c6fc98e50, before the fix landed) |
| T1300 B fork crash | Done | d1bd08cf6 / #759 `pipeline/common/git_spawn.py`, pinned by `test_git_spawn.py`; lane-b.md B10 (1200 spawns, 0 failed) |
| T1300 C heavy.sh timing, E heavy.test 29/31 | Done | 725c30d1b / #755 (waits on conditions); a run-out wait names itself |
| T1300 D chart.render fixed wait | Done | 9a3920a97 / #757; `until()` counts rounds, no `setTimeout` left in `chart.render.test.tsx` |
| T1300 E palette.render 5108 ms vs 5000 | Done | render project `testTimeout: 30_000` (`app/vitest.config.ts:172`, lane B B1) |
| T1300 E load / `onTaskUpdate` | Done in part | worker cap a third of cores, load-following (B1); the timeout still showed in two full gates at load 85-116 (lane-b.md): step 1's "red-then-green < 5 %" proof is open (12.5 % measured 12-10) |
| T1265 1 fork crash | Done | as T1300 B |
| T1265 2 atlas caches' memory | Not real on main | lane-b.md B10: 12.4, 14.4, 13.0 GB peak, no growth per test; a cache-drop try changed nothing, not committed |
| T1265 3 CI blob fetch | Done | 84a85ef8b / #758: seven gzip fixtures under `pipeline/tests/fixtures/review_frozen/`, checked against the blob id |
| T1135 one command lists all pins | Done | `make pins` (`pins.mjs --list`), 480e12d2c |
| T1135 re-cut by one command | Done | `make pins RECUT=1` (Makefile `pins:`); `node app/tools/regs-recut/sync.mjs` (AGENTS W46) |
| T1135 before_pr warns on an answers diff | Left | no `scripts/before_pr.sh` / `before_push.py` line reads the pins (step 6) |
| T1135 follows 48 to about 21 min; data tier names its failing test | Left | no timing since step 6's resumable release: proof is step 6's "next staging release in one run" |
| T1144 one required check | Done | `.github/workflows/ci-ok.yml` (`ci ok`, step 2) |
| T1144 queue skips unchanged areas | Done | `scripts/ci_paths.py` `suites` / `FILTERED`; "a merge group of a tree a PR run already passed re-runs the guards" (W47) |
| T1144 first-push title | Done in part | `scripts/before_push.py:179-190` `title_verdict`; the first push has no PR number, so CI is the first full check (gates.md): step 3 |
| T1144 drop the main push run | Left | `on: push: branches: [main, ...]` with area paths still in app-ci, docs-ci, feeds-worker-ci, pipeline-ci (step 7, "measure first") |
| T1144 shards balanced; xdist | Left | `pytest-xdist` is not in `requirements.txt`; shards are step 2 (spec-shard-balance.md); 392f97cbe cut jobs per PR |
| T1144 build-coho PIPELINE_PY | Done now | `app/tools/build-coho.mjs` takes `PIPELINE_PY` first (the hooks export it), else `.venv`; `--check` passes both ways |
| T1144 delete bloat (the workflow list to the owner) | Left | step 2; ten workflows today (`ls .github/workflows`), none removed; list goes to the owner before any delete |
| T1144 docs PRs at once (AGENTS line) | Moot | the runner wait is a median 0 min (T1144's own 11-25 measure); no rule needed |
| T1193 Makefile PRs 4-6 | Done | root `Makefile` verbs setup, lane, pr, why-red, clean, doctor, pins, rc, prod ...; `pipeline/tests/test_makefile.py` |
| T1193 index pages | Done | `scripts/README.md`, `docs/README.md`; d0edb0155 holds them to the tree budget |
| T1193 `make rollback-data`, SHIPPING.md under 60 lines | Check step 5's proof | `docs/SHIPPING.md` exists (2.9 KB); `rollback-data` came in 480e12d2c; the "fresh clone to Play internal with no agent" proof is open |
