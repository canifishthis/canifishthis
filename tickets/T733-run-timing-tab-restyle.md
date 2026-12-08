# T733 — Switching to the Run timing tab holds the screen for about a quarter second

Status: OPEN (measured 2026-12-07, no code change yet: the first-open stalls need a probe that says what they are)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T733 | Switching to the Run timing tab holds the screen for about a quarter second (the tab's own restyle; every other switch is 0 ms after T716) | OPEN — measured 2026-12-07: Run timing is still the worst switch on its FIRST open (135, 224 ms), warm it is 0-61 ms in a quiet run; left (Claude): attribute the first-open stalls (a `[work]` probe on the phone style compose and the Facts tab's first mount), then fix | — | from T716's measurements 2026-11-14 (262 ms); lane 2026-12-07 |

Source: T716's measurements, 2026-11-14 (`T716-stream-tap-slow-no-feedback.md`, "Run timing 262 ms: the tab's own
restyle, no salmon work in it"). Carried as a loose note until the 2026-11-14 tidy-up; tickets are the sole source.

## Problem
After T716 every other map-mode switch measures 0 ms of blocked screen on the test-bed phone. Run timing still blocks
for about 262 ms: the map restyles all of its run-timing layers in one go when the tab is picked. Build 31's
`tap-stalls` run passed (worst 133 ms, on Run timing), so this is not a failure today, only the slowest switch left.

## Work
1. Measure first on the newest build (`node app/tools/testbed/run.mjs tap-stalls`), cold and warm, so the number is
   current.
2. If it is still the worst: prepare the run-timing style before the tab is shown (as T716 did for the lift), or apply
   it in steps so no single frame holds the screen.
3. No change to what the tab shows.

## Acceptance
- `tap-stalls` shows the Run timing switch under 100 ms blocked, others unchanged.
- The tab's colours and key match before and after (one picture pair).

## Measured 2026-12-07 (step 1)
`tap-stalls` on `n1_pixel_b` (APK df75ba9e3, Mapbox; the bench now watches three warm switches too and opens Run timing
through the Facts tab, 3b34676df: the "Info" tab was renamed, so the old bench never reached it). JS stalls over 50 ms:

| run | Salmon | Run timing, first open | Run timing, warm x3 | note |
|---|---|---|---|---|
| 1 (fresh install) | 74 | not reached (old bench) | not reached | cold start 412 |
| 2 | 122 | 83, 120, **135** | 0 / 61 / 0 | cold start 858 |
| 3 | 92 | 64, **224**, 72 | 180 / 201 / 70 | busy machine: the switch back to Standard stalled 834 |

Reading: the restyle itself (a warm switch) no longer holds the screen in a quiet run; what is left is the FIRST open
(no `[work]` line, so not the salmon). It is still the worst switch, over the 100 ms goal. The noise between runs (run
3) is larger than any fix could show, so no change was made without a probe naming the cost. Pictures of the tab as it
is today (for the after pair): `app/tools/testbed/out/runs/t733-before2/003-tap-stalls-the-run-timing-tab.png` (local,
git-ignored). Other benches still tap "Info" (`mode-switch`, `regs-switch`, `release-follow`): not changed here.
