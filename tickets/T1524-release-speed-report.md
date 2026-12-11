# T1524 — Each release build carries a speed report on GitHub, so speed is seen release to release

Status: IN PROGRESS — 0.12.1 (owner 2026-12-11): built and proved by fixture and dry run (lane A); the first real report comes with the next `make rc`; left (Claude): the lanes' review, then the first rc's report checked

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1524 | Each release build carries a speed report on GitHub, so speed is seen release to release | IN PROGRESS | 3f8a002fd, 6fb4f6a75, 6fb090a86 | the lanes' review; then the next `make rc` attaches the first real report (none was cut here) |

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

## Built 2026-12-11 (lane A)
- The bench: `speed` (`app/tools/testbed/scenarios/speed.mjs`): 5 cold starts (launch to the first screen, `am start -W`;
  launch to the map settled with every tile in, the `[cam]` line), memory peak, and one travelling pan path at z10/12/14 in
  four arms (map, satellite, Private land, Depth), 3 repeats each; run after `tab-times` (Run timing first open, T733).
- The report: `app/tools/testbed/speed-report.mjs` + `lib/speed.mjs`. Each number has a sanity range (a 0 ms cold start, a
  frame under the screen's refresh, fps over it, NaN, an unread refresh rate fail and nothing is compared or published); each
  metric's spread over its repeats is said, and wider than 10 % it gets "no verdict" instead; against the newest earlier
  release that carries a report (a final: finals only), over 10 % worse is flagged SLOWER (a flag for the owner, not a stop).
- `make rc`: a new last step `speed` (`pipeline/rc.py`): the bench through heavy.sh on the fresh `n1_pixel` with this commit's
  test-bed build, then the report attached to the rc tag's GitHub release (made as a prerelease if absent). `DRY=1` says both
  commands. `release --final` carries the rc's report onto `v<x.y.z>` (`--carry`), compared with the last final; a failed
  carry is said with its command.
- Proof (no rc cut, no GitHub write): `pnpm -C app exec vitest run tools/testbed/speed-report.test.ts` (7 tests: the planted
  20 % slowdown flagged on every metric, 5 % not; five kinds of nonsense refused; wide spread = no verdict; `--publish
  --dry-run` and `--carry` through a fake `gh`); `pytest pipeline/tests/test_rc.py` (the step, its rerun, its dry run) and
  `test_release_command.py -k final` (the carry and its failure). A real bench run made a real report:
  `app/tools/testbed/out/runs/speed-before-1/speed-report.md` (local); the numbers are in T1376 and T1154.
- Not verified: `gh release create/upload` against GitHub (never run: no rc was cut); the bench inside a real `make rc`.
