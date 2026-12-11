# T1493 step 0: the baseline (first weekly table, 2026-12-10)

Every later step's proof is a number against this page (G19). Made by `python3 scripts/gate_report.py --days 7`
(definitions: `spec-gate-log.md`); the gate log (`scripts/gate_log.py`) adds its own lines from this PR on.

Window: 2026-12-03 04:57 → 2026-12-10 04:57 UTC (7 days); `python3 scripts/gate_report.py --days 7`.

| number | value | definition / source |
|---|---|---|
| PRs merged | 193 | gh pr list, merged in the window |
| PR lead time | 24.1 min median, 198.1 min p90 | PR opened → merged |
| PR CI wall, code PRs | 10.7 min median, 14.5 min p90 (n=104) | the merged head's pull_request runs, all four CI workflows: first created → last done |
| PR CI wall, docs-only PRs | 1.2 min median, 3.9 min p90 (n=89) | the same, PRs ci_paths.py calls docs-only |
| merge-queue groups | 189; red 0 % (0/189); wall 3.0 min median | merge_group runs by head sha |
| red PR runs | 3 % (43/1384) | pull_request runs that ended failure |
| re-run to green (CI) | 0 % (2/2140) | a PR or queue run that passed on attempt > 1: the same code, red then green |
| red main pushes | 1 % (3/404) | push runs on main |
| time to restore | 68.7 min median (n=3) | a red main push run → the next green run of that workflow on main |
| pipeline shards | spread 46 % median; slowest leg 5.6 min median (n=15); per leg 1/4: 219 s, 2/4: 321 s, 3/4: 184 s, 4/4: 267 s | (slowest − fastest) / slowest per run; a leg is the job, setup included |
| app shards | spread 37 % median; slowest leg 9.7 min median (n=15); per leg 1/4: 394 s, 2/4: 541 s, 3/4: 377 s, 4/4: 536 s | (slowest − fastest) / slowest per run; a leg is the job, setup included |
| deploys a week | 1.0 rc (staging + internal), 0.0 prod, 1.0 data | tags in the window: data/r-5fdc1a49235d, v0.12.0-rc.1 |
| change failure rate | 0 % (0/1) | rc tags superseded by a later rc of the same version |
| Mac full gates | 129; mean 11.2 min; FAIL 29 % (38/129) | gate-history.tsv (before_pr.sh) |
| Mac docs-only gates | 55; mean 17 s | gate-history.tsv |
| Mac red-then-green | 79 % (30/38) | a full FAIL then PASS on the same branch within 60 min |
| Mac gate hours a day | 12-05 4.4 h, 12-06 5.0 h, 12-07 6.5 h, 12-08 5.4 h, 12-09 3.1 h | gate-history.tsv seconds summed per day |
| gate log | no lines yet | gate-log.jsonl starts with step 0 |

## Where the CI wall goes (step times, 8 recent green PR runs each, seconds)

| job | checkout | setup (pip / pnpm + venv) | tools | the work |
|---|---:|---:|---:|---:|
| pipeline `tests (i/4)` | 8-18 | 25-38 pip | 6-17 tippecanoe | Tests 136-340 (shard 2 the slowest in most runs) |
| pipeline `check` | 8-9 | 25-35 pip | – | emit --check 45-78, mini release 12-16 |
| app `vitest (i/4)` | 7-17 | 41-59 (pnpm + venv pip) | – | vitest 262-532 |
| app `gates` | 10 | 49-53 | – | check:fast 109-131 |
| app `bundles` | 8 | 12 (no venv) | – | web 31-41, native 67-75 |

Read: the PR wall (10.7 min median) is the slowest app vitest leg (setup ~50 s + up to 532 s); the pip install
runs in every Python job (25-40 s, the pip cache only saves the download); both shard sets are cut by path, not
time (spread 37-46 %). Docs-only PRs already meet "<2 min" at the median (1.2), not at p90 (3.9).

## Targets (plan step 2, A2)

| proof | baseline | target |
|---|---|---|
| PR CI wall, code PRs (median) | 10.7 min | ≤ 6.4 min (−40 %) |
| PR CI wall, docs-only (p90) | 3.9 min | < 2 min |
| pipeline shard spread / slowest leg | 46 % / 5.6 min job (Tests ≤ 340 s) | < 15 % / Tests ≤ 270 s |
| Mac red-then-green | 79 % of 38 FAILs | < 5 % (step 1, lane B) |
