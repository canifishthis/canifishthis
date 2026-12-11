# T1376 — The map lags when panning around (a production report)

Status: DROPPED — not reproduced (Mapbox emulator 2026-12-11: 56-60 fps in every arm); owner 2026-12-11: close, each rc's speed report (T1524) watches the pan

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1376 | The map lags when panning around | DROPPED — not reproduced; owner: close, watch the speed reports | 3f8a002fd, 50d6cbade | — (T1524's report per rc carries the same pan) |

Source: production report 0d1a819ca7a0082a (2026-12-03 03:27 UTC, sent as "rule"): "Lots of lag scrolling around in map".
No water, platform or build in the summary; production ran 0.11.0 then.

## Work
1. Reproduce on the emulator and one real Android phone: frame times while panning at the zooms a reader uses, with and
   without satellite and the depth/access layers (0.11.0 added both).
2. Find the cost (layer count, a style expression, a source re-read on move, JS work on camera change) and fix it.
3. Feed the numbers into the Mapbox trial (T1155) as the MapLibre baseline.

## Acceptance
Before/after frame times on the same pan path; no layer lost. Size: M. Owner: no.

## Measured 2026-12-11 (lane A, 0.12.1): the emulator does not lag
Bench: `speed` (`app/tools/testbed/scenarios/speed.mjs`, 3f8a002fd): the same travelling pan (8 swipes, new ground each)
from -122.05,49.25 at z10 / z12 / z14, 3 repeats each, in four arms (drawn map; satellite; Private land on; the Facts tab's
Depth). Frame times are the map's own surface (SurfaceFlinger). Command: `HEAVY_LOCK=~/.claude/heavy-job-4.lock
TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 scripts/heavy.sh speed 30 -- bash app/tools/testbed/session.sh --build -- node
app/tools/testbed/run.mjs tab-times speed --no-r2 --out <dir>`; report: `node app/tools/testbed/speed-report.mjs --run <dir>
--tag <tag> --no-previous`. APK 3f8a002fd (Mapbox SDK 11.33.0), n1_pixel_b (API 35, 2.4 GB, 60 Hz).

| arm | z10 fps / p95 ms | z12 fps / p95 ms | z14 fps / p95 ms | frames over 50 ms (9 pans) |
|---|---|---|---|---|
| map | 57.4 / 20.5 | 58.4 / 20.1 | 59.6 / 19.4 | 15 |
| satellite | 56.8 / 21.2 | 56.9 / 20.3 | 56.9 / 21.2 | 28 |
| private land | 57.7 / 19.6 | 57.1 / 20.0 | 59.6 / 19.4 | 18 |
| depth (Facts) | 59.6 / 18.6 | 58.4 / 19.1 | 60.2 / 18.2 | 6 |

Reading: 56-60 fps and a p95 of 18-21 ms everywhere: the emulator draws with this Mac's GPU, so it cannot show a mid
phone's GPU cost. The JS thread's worst lag during a pan is 19-51 ms (`[pan]` probe), and Mapbox draws on its own thread.
Satellite has the most hitches over 50 ms (28 in 9 pans, against 6 on Depth): the network imagery, the likeliest cost on a
phone. No change was made: nothing measured names a cost on this device, and the margin (10 %, owner 2026-12-11) needs a
before on the device that lags. Pictures per arm and zoom: the run's `014`-`028` shots (local, git-ignored,
`app/tools/testbed/out/runs/speed-before-1/`).

## Owner
- [x] 2026-12-11 — The lag is not seen on the emulator: measure on a mid phone over USB / Play pre-launch devices / ask the
  reporter / close and watch the speed reports? → owner 2026-12-11, verbatim: "Close, watch reports" (D: closed as not
  reproduced; each rc's speed report, T1524, runs this same pan in four arms and flags a 10 % slowdown).
