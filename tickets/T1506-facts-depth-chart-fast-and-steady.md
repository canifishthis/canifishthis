# T1506 — A lake's depth chart on Facts opens fast, and the page does not jump when it arrives

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1506 | Depth mode → tap a charted lake: the chart shows soon, the Facts page keeps its layout while it loads | OPEN | — | all |

Source: owner 2026-12-09 (0.12.0 Play internal, versionCode 52), verbatim: "If in depth mode and you click a lap
with a chart the facts page opens quick but then the chart shows up WAY later and it feels jank everything moves
and it feels slow Need a way to both speed up and make less janky". ("lap" read as lake.)

What happens: Facts → Depth mode → tap a lake that has a depth chart. The Facts page opens at once; the chart
appears much later, and when it does, everything below it moves down.

What to do:
1. Measure first (AGENTS 42): the time from tap to page and from tap to chart on `n1_pixel_mapbox` (reinstall
   only), split into fetch (where the chart comes from: release file, network, offline store), decode and draw.
   Start: the Facts / Info tab (`T1297.info-tab.test.tsx`) and the depth chart component it draws.
2. Faster: whatever the measure shows (prefetch the chart on the tap or when the lake is in view, a smaller first
   picture then the full one, cache what was drawn). A target agreed with the owner from the measured numbers.
3. Steady: the chart's place is held from the first frame (its known size, with a plain loading state inside it),
   so nothing below moves when the chart arrives (no layout shift). A failed load shows and reports (W46).
4. Proof: before/after timings and a frame-by-frame capture showing no shift; a test that the space is held.

Step 3 as built (T1535, PR #843): the pane hold waits for the lake file (lakes only) and the lake's box, so the map's height (core
`factsMapFrame`, 160-320) is known in the first frame shown. Only if the box read is still going then, a plain box of the same
height (168 px until the box is known) with loading words stands where the map will be; a read that ends with no box or fails shows
the page without a map, never a spinner. Still open: the map's own first draw is slow cold (about 4-7 s on the emulator), and the
frame-by-frame no-shift capture.
