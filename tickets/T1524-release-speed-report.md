# T1524 — Each release build carries a speed report on GitHub, so speed is seen release to release

Status: OPEN — 0.12.1 (owner 2026-12-11); with the T1154 bench and the T1376 / T733 perf lane

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1524 | Each release build carries a speed report on GitHub, so speed is seen release to release | OPEN | — | the bench numbers per release build, attached to its GitHub release; a check that the numbers make sense |

Source: owner 2026-12-11, answering the T1154 margin question, verbatim: "10% everywhere but also each release build
should have in gh a speed report that is stored in gh with release so we can see how it changes for a release. need to
make sure our speeds actually make sense too". Related: T1154 (the device bench, its 10 % margin), T1376 (pan lag),
T733 (Run timing first open), T1493 (`make rc` / `make pr-build`, the release path).

## Work
1. One speed bench on the testbed (the `tap-stalls` / `tab-times` benches and the T1154 pan path): cold start, first
   paint, pan frame times, the tab switches, memory; Mapbox build on the mid Android emulator through heavy.sh.
2. `make rc` (and the prod promote) runs it on the build it ships and attaches `speed-report.md` + its JSON to the
   GitHub release of that tag; the report compares with the last release's and flags anything over 10 % slower.
3. "Speeds actually make sense": each number is checked against a sanity range (no 0 ms, no frame time under the
   screen's refresh, runs' spread reported); a bench whose spread is wider than the margin says so instead of a verdict.

## Acceptance
A release on GitHub carries the report with a comparison to the one before; a planted 20 % slowdown is flagged
(mutation); a nonsense number fails the sanity check. Size: M. Owner: no (he reads the reports).
