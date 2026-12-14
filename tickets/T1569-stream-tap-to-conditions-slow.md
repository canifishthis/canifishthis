# T1569 — Opening a stream's Conditions from a tap is very slow

Status: IN PROGRESS — owner 2026-12-14 (phone, Pixel, rc.3 build), for the rc.3 rebuild; left (Claude): the PR to main merged (perf/T1569-stream-tap), then the owner tries Chehalis on the next rc

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1569 | Tap on a stream → Conditions is very slow | IN PROGRESS | 4fd0c8c18 | merge the PR; the owner tries Chehalis on the next rc |

Source: owner 2026-12-14: "when clicking on stelream to open conditions it is super slow." (Chehalis River, Pixel.)

## Cause
A water opened over the map is built hidden and shown when every part says it is drawn (T498/T508 `paneReveal`). The
Conditions view's route map (`DonorMap` → `MiniMap`, a second Mapbox map) is one of those parts. It sits under the
estimate, the reading and the chart, below the first screen, and its first full draw took ~0.9 s more than the panel. A
first tap ran out the whole 1.2 s hold. So the reader looked at a map that ignored them for 1.3-1.6 s, while the reading
and the chart had been ready (behind it) at ~0.45 s. Waters with no gauge have no route map and opened at ~0.4 s.

## Fix (perf, 4fd0c8c18)
A held pane waits only for a map on its first screen. `MiniMap` measures where the held pane laid it out
(`measureInWindow`); one whose top is below the window lets the pane go, and its own draw follows in place (its box is its
final size: nothing moves). A map in view still holds the pane (T508). Test: `MiniMap.paneHold.test.tsx` (mutation-proved).
No gauge, reading or wording changes: which gauge leads and what it says are untouched.

## Numbers (emulator n1_pixel_mapbox, test bed `cond-open`, 3 taps per water, first then warm)
Time from the tap to the reading and chart on screen (`seen`: the later of the pane shown and the panel drawn).

| water | gauge | before (ms) | after (ms) |
|---|---|---|---|
| Chehalis River | 08MG001 | 1567, 1311, 1407 | 962, 518, 647 |
| Coquitlam River | 08MH002 | 1598, 1489, 1389 | 904, 489, 652 |
| Chilliwack River (a gauge dot tap) | 08MH103 | 1236, 841, 817 | 1128, 839, 925 |
| Norrish Creek | none | 471, 367, 379 | 374, 416, 395 |

- Chilliwack's target point is the Vedder gauge dot: the T1556 path (the ring shows, the page opens `GAUGE_LIT_MS` 350 ms
  later), never held: unchanged by design.
- What is left of every tap: ~300 ms from the touch to the map's JS handler (`press` in the `[open]` trace), before any
  of this view's code runs (the native map's tap confirmation). Not this ticket; a follow-up if the owner wants it.
- The first tap of a water still waits on its SQLite reads (`sqlWait` up to ~2.8 s summed over ~50 queued calls).

## Measuring it
`node app/tools/testbed/run.mjs cond-open` (test-bed build: `[info] cond:*` stamps in `WaterConditions` / `ConditionsPanel`).
The rc speed bench now runs it (`pipeline/rc.py`), and the speed report carries `cond.<water>.first` / `.warm`.
