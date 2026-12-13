# T1506 — A lake's depth chart on Facts opens fast, and the page does not jump when it arrives

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1506 | Depth mode → tap a charted lake: the chart shows soon, the Facts page keeps its layout while it loads | OPEN | — | step 2 (a warm engine at start, or a target with the owner); the no-shift capture |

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

Measured 2026-12-12 (n1_pixel_b, test-bed build, `facts-open` with `FACTS_CYCLES=2`; times in ms from the tap; the new
`map mounted / style / frame / idle` probe marks in `native/mapbox/View.tsx`, test bed only):

| run | mounted | style | first frame | idle |
|---|---|---|---|---|
| cycle 1 cold | 1961 | 2016 | 2025 | 2525 |
| cycle 1 warm | 554 | 601 | 608 | 1065 |
| cycle 2 cold | 2483 | 2556 | 2559 | 3143 |
| cycle 2 warm | 1022 | 1140 | 1150 | 1744 |

The cold cost is all before the map view mounts (about 1.4 s more than warm). From mount to idle takes 0.5-0.7 s, cold
or warm, so tiles and style are not the slow part. That points to the first Mapbox map view the app makes (the engine
and its GL surface). A cheap fix is not in this batch: warming the engine at start (a hidden map made after the first
screen) costs memory on every start and wants its own measure. The probe's `mapDrawn` mark stays empty on this path;
`mapIdle` stands in for it.

Owner 2026-12-13 (asked: warm on card open / warm at app start / accept the time), verbatim: "it is most bad when you click a item
in the facts map to open the card. why cant it just use the map that is already open or something ? idk just seems weird the way it
is done now." Read: the slow moment is a tap on the main map (Depth mode) opening the card, whose Facts tab then makes a second map
view of the same lake; he asks that the open map be used. Next: a feasibility read of showing the browse map itself in the pinned
Facts slot (or keeping one small map alive and reused), with the cost of each, before any build; the pick goes back to him.

Owner 2026-12-13, clarified (verbatim): "i mean clicking a stream in facts map to open its card"; "we want to be memory efficient
too."; asked where: "Tapped on the main map facts map that has depth or runs maps if you click it there to open card"; Back:
"Back returns" (picked). So: the main browse map in Depth or Runs mode → tap a water → its card; the Facts tab's pinned map is a
SECOND Mapbox view made cold (~1.4 s) while the browse map stays mounted hidden under the card (Shell.tsx `keptStyle`, opacity 0).
Read (lane, 12-13): re-parenting the browse map has given black/grey surfaces before; a kept-alive second view still costs memory.
Plan: a trial where the pinned slot shows the browse map itself (no second view on phone; web unchanged), measured: open time and
memory (dumpsys meminfo) before/after; the pick goes to the owner with pictures.

