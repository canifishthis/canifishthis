# T1391 — Measure how late the app's per-tile labels arrive through JS, and whether today's app flashes

Status: OPEN — not started (owner 2026-12-03)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1391 | Measure how late the app's per-tile labels arrive through JS, and whether today's app flashes | OPEN — not started (owner 2026-12-03) | — | instrument the T74 route in a debug build, measure its delay from tile request to label, and check the real app for flashes on Android |

Source: owner 2026-12-03, verbatim: "file the JS route check as its own ticket". It comes out of T1390 round 2.

## Why
T1390 round 2 (throwaway lab, MapLibre Native android-v13.8.0, emulator) showed that per-tile labels set at the tile
request (`MapView.addOnTileActionListener`) never flash, as long as they land within about one frame: labels 16 ms
late did not flash, 50 ms late flashed during pans (3 frames, up to 1,905 px), 150 ms late flashed at first load too.
The real app already labels per tile, but through JS: the binding patch (T74, T420, `MLRNVectorSource`) reads the
tile's ids from the PMTiles archive on a reader thread and sends them to JS as `MLRNTileIds`, and the colouring
engine in JS sets the feature-state. How long that round trip takes, and so whether today's app flashes, was never
measured.

## Work
1. In a debug build of the real app, time each step for every tile: the tile request (native), the ids read, the
   `MLRNTileIds` event reaching JS, the `setFeatureState` calls leaving JS, and the state reaching the source
   (native). Report the delay from request to label as p50, p95 and max, at first load, during pans and during zooms.
2. The flash check, on the real app: run the same script as T1390 (first load, 6 pans, 2 zooms, day changes) on the
   Android emulator with a test colour for "no label yet", recorded and counted per frame as in T1390. Any frame with
   that colour fails.
3. Write the numbers and the flash result into this ticket, with a picture of any flash.

## Bounds
Measure only: no change to the app's behaviour here (a fix, if one is needed, is its own ticket, and waits on the
Mapbox decision, T1155, like T1390). The timing code stays out of release builds. Emulator runs go through
`scripts/heavy.sh` (rule 18). Android only; iOS is a later ticket. Severity: research (a possible visible bug). Size: S.
