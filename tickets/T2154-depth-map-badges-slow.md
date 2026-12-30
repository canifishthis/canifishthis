# T2154 — Facts' Depth map takes over 4 seconds to open on a phone

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2154 | Facts' Depth map takes over 4 seconds to open on a phone | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the Mac's test of T2149, 2026-12-30: Runs to Depth took 4.4 to 4.8 s on the Android emulator (rc.3: under 0.2 s), Runs to Stocked 0.2 to 0.9 s.

## Owner
- [x] 2026-12-30 — "Fix the slow Depth and Stocked maps on Facts for rc 4?" → "Fix both in rc 4"

## Why it was slow
The marks of the Depth map (T2125, after rc.3) are drawn dot by dot in the app before the map is shown. Nine samples of every dot each asked every piece of a
sign's lines how far away it is, for each picture and theme anew, every time the map got its marks.

## What it does
- A sample asks only the pieces near it, and a fish is read row by row.
- Each shape is worked out once and kept; its colours and the other theme are painted from it.
- The pictures are the same byte for byte (all three themes, pinned in `app/tools/T2125.chart-marks.test.ts`).

Counted in the cloud, all badges of one theme, with node's compiler off (`--jitless`, the nearest thing to the phone's engine there):

| | before | first time, after | again, after |
|---|---|---|---|
| Depth's 7 | 10,216 ms | 325 ms | 13 ms |
| Stocked's 42 | 2,422 ms | 246 ms | 45 ms |

## Timed on the Mac (2026-12-30, joined with T2149, against T2149 alone; tap to the tab's change)
| | before | after |
|---|---|---|
| Android, Depth again | 4.5 s | 0.4 s |
| Android, Stocked again | 1.1 to 1.3 s | 0.6 s |
| iPhone simulator, Depth again | 4.6 to 5.4 s | within 1.0 s |

Before, the first Depth after a start changed its tab at once and its badges came late: the lakes' places are read then, and the drawing starts after them.
Depth matches the old map pixel for pixel on the normal, dark and satellite maps (iPhone), at one place and zoom.

## Not verified
- Real phones, other zooms, Stocked on the dark map and on satellite.
