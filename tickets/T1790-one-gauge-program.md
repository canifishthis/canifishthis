# T1790 — One gauge program: the Python copy is retired

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1790 | One gauge program: the Python copy is retired | IN PROGRESS | — | the pull request; one run of `scripts/dev-build.sh` on the Mac |

Release: this release
Affects: repo only

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 6 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"

## Why

The program that publishes the gauge readings existed twice: the feeds worker's (the one anglers read) and a Python one,
about 3,000 lines, kept as the worker's specification and for the local dev feed. A test held them equal, so 21 of the 47
gauge changes since November 1 were made twice.

## What changed

T1685's rules (PR 1219, both programs) were joined on 2026-12-22: its cases stay in `gauges.quantities.test.ts`, and the saved
run was written again: three stations of the recording now show the flow their newest row lacks, nothing else moved.

| before | now |
|---|---|
| `pipeline/gauges/feed/` publish, change, forecast, skill, year_backfill | removed |
| the thresholds, model weights, score settings and the holiday calendar inside them | `pipeline/gauges/feed/policy.py`, still generated into the app and the worker; no value moved |
| parity: both programs run on one recording | `gauges.golden.test.ts`: the worker against the Python's saved run (25 files, 2 notices) |
| 19 Python test files of those programs | `gauges.saved.test.ts`: every call they made of 55 functions, with the Python's answer, asked of the worker; `gauges.orchestration.test.ts`: the cases that talk to a source or carry the last run forward |
| the monthly score's parity | the Python's saved scores of the same two months (`gauges-score-saved.json`) |
| `scripts/dev-build.sh` ran the Python | runs the worker's own code (`parity/gauges/dev-feed.ts`) |
| the worker typed the temperature bands and percentile steps again | it reads the generated ones |

Kept in Python: the climatology from HYDAT, the datum changes, station liveness, the reminder sender, and both DFO readers
(the release build needs the Python one).

A deliberate change of the feed: `GAUGE_GOLDEN=write` rewrites the saved run from the worker (refused on CI); the saved
answers are edited by hand. Both files say so at their top.

Gone with it, on purpose: the scoring command line (`POST /run/skill` scores any month), `year_backfill` (its files were no
longer served since T1337), and the script that recorded a new set of source answers.
