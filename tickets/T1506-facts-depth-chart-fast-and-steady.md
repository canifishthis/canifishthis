# T1506 — A lake's depth chart on Facts opens fast, and the page does not jump when it arrives

Status: PARTIAL — 1.0.1; the window is built as the phone's one path (2026-12-13); left (Claude): the no-shift capture on the Mac (bench ready, "Device steps"), then the owner checks it on his phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1506 | Depth mode → tap a charted lake: the chart shows soon, the Facts page keeps its layout while it loads | PARTIAL | window built 12-13 | the owner checks the window on his phone; the no-shift capture; a cold first open with no browse map behind the card is still slow; plus T1535 (merged, T1599) |

Release: this release
Affects: both apps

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

Owner 2026-12-13 ~01:05 (asked by dialog with the Cultus Lake Facts shots, switch off vs on, and this n1_pixel_b table, median ms
from the tap to the Facts map idle, 3 cycles: first open 4278 off / 3868 on; second open 4176 off / 1174 on; memory with the card
open 520 MB off / 472 MB on; on, the map credits show as an "i" button), verbatim: "A: ship the window (Recommended)". Next: the
window is the phone's only Facts-map path (the `EXPO_PUBLIC_T1506_REUSE` switch and the phone's second Facts map go); web unchanged.

Built 2026-12-13 (owner: "A: ship the window"). The window is now the phone's only Facts-map path when a card opens over the kept browse
map. The `EXPO_PUBLIC_T1506_REUSE` switch and its `reuseFlag` files are gone; one small native/web pair (`factsWindowOn`) says the phone
has the window and the web does not. Web (MapLibre) is unchanged. When there is no kept browse map behind the card (a card opened from
a search on a list tab, a link, a saved list, or a gauge page), the Shell offers no window and the card draws its own small map as
before, so it still shows a Facts map; that case is the slow first draw (about 4 s cold) and has no change yet. The "i" button for the
credits shows in the window as shown to the owner. The test-bed marks stay; the `facts-window` scenario has one mode now, and an iPhone twin
`facts-window-ios` was added. Proof: see the lane report for this build (Pixel and iPhone shots, timings).

Review round 2026-12-13: (1) Back's restore is held: the browse map re-fits whenever its fit key changes, so once the window ended the shell's
own subject (a fly, a search pick, the arrival) took over and re-fitted to the old box, and the 3 s clear did it again. `nextRestoreHold`
keeps the restore as the fit until the shell's subject changes; tests for a Back after a search or a fly and for the 3 s clear. The
`facts-window` scenario checks that the map after Back is the one before the tap. (2) The reader's camera is saved when the slot asks, not
in the async measure. (3) Pitch and bearing: the browse map is north up with no tilt (rotate and tilt are off), so lon, lat and zoom are
the whole camera. (4) The page turns see-through from the slot's own `on` (`claim`). (5) The slot's top edge is measured when it lays
out; the slot is pinned above the scroll, so it only moves when the layout does. Not re-measured otherwise.

## Merged in 2026-12-15 (T1599): T1535 — The phone app warms up what a first tap needs, so the first Facts (and other tabs) open fast
From tickets/T1535-app-warms-up-so-first-taps-are-fast.md (full text in the archive after the next archive pass).
1. The phone app warms up what a first tap needs (owner 2026-12-11, build 53: "first load of a lake in facts took foreverrrrrr to load. we need to have a way that the app (maybe not webapp) but definitely the app should be able to warm up stuff so clicks are super snappy right away.").
2. Measure first (AGENTS 42): cold first open of a lake's Facts against the second on `n1_pixel_mapbox` (data read, decode, map/style load, screen mount). Then warm up after start-up in idle time whatever the measure blames (open data files, parse indexes, pre-mount tab screens, warm the Mapbox style). Phone first; web only if cheap. Shares the depth-chart part with this ticket. Proof: before / after cold numbers. Release 0.12.1.

## Device steps for the Mac (written 2026-12-18 from a cloud thread; nothing here needs thinking)
Built in the cloud: `facts-window` takes `FACTS_FRAMES=1`: the first cold open (Depth mode, a map tap on the lake) is recorded
from 1.5 s before the tap and cut by `pane-frames.py open` into the screens shown (`<label>-open-strip.png`, `-open-s<n>.png`,
`-open-screens.json`). Not run: the cloud has no emulator. Scenario `facts-window`, the kept emulator `n1_pixel_mapbox`, port
5580, `install -r` only (no new monthly user).
1. `FACTS_FRAMES=1 FACTS_SHOTS=1 FACTS_CYCLES=1 FACTS_LABEL=noshift TESTBED_AVD=n1_pixel_mapbox TESTBED_PORT=5580
   scripts/heavy.sh t1506 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs facts-window`
   (busy lane 1? the same line on 5584: `HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job-4.lock TESTBED_AVD=n1_pixel_b
   TESTBED_MAPBOX_AVD=n1_pixel_b TESTBED_PORT=5584`).
2. Read the finding "noshift the open, frame by frame" and `noshift-open-strip.png`. Pass: from the first screen that shows
   the Facts page, the page below the map slot (the facts, the depth key) is in the same place in every later screen; only
   the slot's inside changes (loading box, then the map). A screen where anything below the slot moves: keep T1506 open and
   put the strip's screen numbers here.
3. Write the numbers (screens, settled ms, Back's "% of the middle changed") here. Then only the owner's phone check is left:
   it goes to the release pass, not before arming (cloud rule). The cold open with no browse map behind the card stays open.

