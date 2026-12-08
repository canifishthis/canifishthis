# T1376 — The map lags when panning around (a production report)

Status: OPEN — 0.12.1 (T1411 scope split, owner 2026-12-07: performance after 0.12.0); measure on Mapbox first (the phones are Mapbox, T1433)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1376 | The map lags when panning around | OPEN — 0.12.1 | — | measure the pan on a mid phone on Mapbox (frame times, layers drawn), find the cost, fix |

Source: production report 0d1a819ca7a0082a (2026-12-03 03:27 UTC, sent as "rule"): "Lots of lag scrolling around in map".
No water, platform or build in the summary; production ran 0.11.0 then.

## Work
1. Reproduce on the emulator and one real Android phone: frame times while panning at the zooms a reader uses, with and
   without satellite and the depth/access layers (0.11.0 added both).
2. Find the cost (layer count, a style expression, a source re-read on move, JS work on camera change) and fix it.
3. Feed the numbers into the Mapbox trial (T1155) as the MapLibre baseline.

## Acceptance
Before/after frame times on the same pan path; no layer lost. Size: M. Owner: no.
