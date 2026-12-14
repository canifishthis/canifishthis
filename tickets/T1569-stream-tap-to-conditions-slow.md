# T1569 — Opening a stream's Conditions from a tap is very slow

Status: IN PROGRESS — owner 2026-12-14 (phone, Pixel, rc.3 build), for the rc.3 rebuild; left (Claude): the PR to main merged (perf/T1569-stream-tap), then the owner tries Chehalis on the next rc

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1569 | Tap on a stream → Conditions is very slow | IN PROGRESS | dd653d305, 897f846ad, a98f96a3a, c6f2aec19 | merge the PR; the owner tries Chehalis on the next rc |

Source: owner 2026-12-14: "when clicking on stelream to open conditions it is super slow." (Chehalis River, Pixel.)

## Cause
A water opened over the map is built hidden and shown when every part says it is drawn (T498/T508 `paneReveal`). The
Conditions view's route map (`DonorMap` → `MiniMap`, a second Mapbox map) is one of those parts. It sits under the
estimate, the reading and the chart, below the first screen, and its first full draw took ~0.9 s more than the panel. A
first tap ran out the whole 1.2 s hold. So the reader looked at a map that ignored them for 1.3-1.6 s, while the reading
and the chart had been ready (behind it) at ~0.45 s. Waters with no gauge have no route map and opened at ~0.4 s.

## Fix (perf, dd653d305; after review 897f846ad, a98f96a3a, c6f2aec19)
A held pane waits only for a map on its first screen. The hold takes a skippable wait (`PaneHold.wait(skip)`), asked only
once every other part of the pane is in (the page above the map final), and asked by a wait that arrives in the commit the
rest finished in too. `MiniMap` then measures where it was laid out: below the window lets the pane go and its draw follows in
place (its box is its final size: nothing moves). A map in view, or one that moved into view before the rest was in, still
holds the pane (T508). Tests: `MiniMap.paneHold.test.tsx` (four cases, three mutation pins). No gauge, reading or wording changes.

## Numbers (emulator n1_pixel_mapbox, test bed `cond-open`, 3 taps per water, first then warm)
Time from the tap to the reading and chart on screen (`seen`: the later of the pane shown and the panel drawn).

| water | gauge | before (ms) | after (ms) |
|---|---|---|---|
| Chehalis River | 08MG001 | 1567, 1311, 1407 | 962, 518, 647 |
| Coquitlam River | 08MH002 | 1598, 1489, 1389 | 904, 489, 652 |
| Chilliwack River (a gauge dot tap) | 08MH103 | 1236, 841, 817 | 1128, 839, 925 |
| Norrish Creek | none | 471, 367, 379 | 374, 416, 395 |

After the review's change (the map asked only once the rest is in), Coquitlam again: 923, 658, 619 (Chehalis's run stopped on a
flaky Maestro tab tap before its taps). A first version of that change dropped the ask when the map mounted in the panel's
last commit: held to 1.3-1.6 s on the emulator, found by this run, fixed and pinned.

- Chilliwack's target point is the Vedder gauge dot: the T1556 path (the ring shows, the page opens `GAUGE_LIT_MS` 350 ms
  later), never held: unchanged by design.
- What is left of every tap: ~300 ms from the touch to the map's JS handler (`press` in the `[open]` trace), before any
  of this view's code runs (the native map's tap confirmation). Not this ticket; a follow-up if the owner wants it.
- The first tap of a water still waits on its SQLite reads (`sqlWait` up to ~2.8 s summed over ~50 queued calls).

## Measuring it
`node app/tools/testbed/run.mjs cond-open` (test-bed build: `[info] cond:*` stamps in `WaterConditions` / `ConditionsPanel`).
`make rc`'s speed step runs it as its own session after the bench (`pipeline/rc.py`); a failure there only warns, and the
speed report carries `cond.<water>.first` / `.warm` when `cond-open.json` is there (absent: MISSING vs previous, a warning).
