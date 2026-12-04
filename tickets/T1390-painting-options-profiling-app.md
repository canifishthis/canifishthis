# T1390 — Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour

Status: PAUSED — rounds 1 and 2 written below (2026-12-03); waits on the Mapbox-or-not decision for mobile (T1155)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1390 | Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour | PAUSED — rounds 1 and 2 written below (2026-12-03); waits on the Mapbox-or-not decision for mobile (T1155) | — | paused until the mobile map decision (T1155); then the phone way is picked; left: a real phone, iOS, Mapbox, CPU; the app's JS route delay is T1391 |

Source: owner 2026-12-03, answering T1389's question (which way gets measured), verbatim: "Can't bake them in because it
can change daily etc and we don't want to regen the tiles...  We need to make  sure the colors won't flash their base
color before rendering the new color.  We will want to create a ticket to just run some basic tests on a simple throw
away app to see how they behave. Especially maplibre one. But that could be a ticket profiling the options with checks
that panning etc won't flash wrong color".

Who runs it (owner 2026-12-03, verbatim): "This agent could run the basic quick tests on a throw away branch/ worktree
that will be removed after". So the T1389 chat runs basic quick tests in a throwaway worktree, writes the results here,
and removes the worktree and its branch afterwards. Nothing from it is merged except this ticket's text.

## What is ruled out
- Values baked into the tiles (T1389's "values baked into the tiles, picked by an index"): the values change daily, and
  the tiles are not rebuilt for that (owner, above).

## Work
1. A small throwaway app, kept apart from the real app (no change to `app/`, the style or the patch). It loads one
   PMTiles archive of real sections, offline, and colours them through each option below.
2. The options, MapLibre first (the owner: "Especially maplibre one"). Each is described, with its sources, in T1389's
   "## Findings":
   - feature-state, batched per source-layer (what the phone does today), on the release android-v13.8.0 (it carries
     #4919);
   - `global-state` / `setGlobalStateProperty` for the values the style holds (the day's profiles, the salmon day, the
     basins), in place of today's style swap (~225 ms, N1, which drops every feature-state);
   - today's style swap with a relabel, as the baseline;
   - on Mapbox (T1155): feature-state batched on the native side, against one bridge call per state.
3. For each option, measure (Rule 42, reproducible): the time from a change (a new day, new live data) to the last
   section drawn in its new colour; frame times while panning and zooming; and CPU.
4. **The flash check** (the owner's main ask): no section is ever drawn in its base colour, or any colour other than
   its label, while it pans into view, during a zoom, as a tile loads, or after a change. Say how each frame is checked
   (for example a screen capture compared against the labels). A flash is a failure, whatever the speed.
5. Write the numbers and the flash results into this ticket. The owner picks what the real app takes up, as its own
   ticket.

## Results (2026-12-03, quick tests)

Run by the T1389 chat in a throwaway worktree (branch `throwaway/T1390-paint-lab`, never pushed, removed after). One
`stream` line layer from the real `atlas.pmtiles`, offline. 12 labels; each id gets label `id % 12`. Even days have every
label open (green), odd days have every label closed (red). **Magenta means "no label yet"**: any magenta on screen is
a flash. Not tested: Mapbox (needs a token; T1155) and a real phone (emulator only).

**How flashes were checked.** Web: every rendered frame read back with `gl.readPixels` and its magenta, green and red
pixels counted. Phone: `screenrecord` of each run, decoded at 270x600, more than 40 magenta pixels in a frame counts
as a flash. Limit: the emulator's recorder writes a frame only when the screen changes, so a flash shorter than one
frame could be missed, and how long a flash lasts on the phone is not measured. The web check has no such gap.

### Web (maplibre-gl 6.19, headless Chromium, Apple M5 Pro)
| How the day changes | Call | New colour on screen | Flash |
|---|---|---|---|
| `setPaintProperty` with a new `match` (today's web way) | <1 ms | next frame (~10–14 ms) | none |
| `setGlobalStateProperty` (the lists in global state) | <1 ms | 8–28 ms; in 1 of 6 runs one frame mixed old and new colours | none |
| `setStyle` swap, then label again | — | 2 blank frames, then new colour at ~17–25 ms | none |

Panning with labels set in the `sourcedata` tile event (the web engine's way today): 0 flash frames. A control that
labels 80 ms late flashed (36 frames, up to 685 px), which shows the check catches flashes.

### Phone (MapLibre Native android-v13.8.0 Vulkan, Android emulator, `-gpu host`)
| How the day changes | Call | First frame | Fully drawn | Flash |
|---|---|---|---|---|
| `setProperties(lineColor(match))` (today's phone way is a whole style swap) | 0–12 ms | 1–4 ms | 9–16 ms with few states; 0.7–0.8 s with 1.28M states | none |
| `Style.setGlobalStateProperty` | 0 ms | 1–2 ms | 10–14 ms (states not applied in that run, see below) | none |
| `setStyle` swap, then label again | 1–10 ms | 5.5–13.5 s | 5.5–26 s | no magenta seen (the screen is blank, then the new colour); but every state is dropped, and labelling again takes 5.5–7.5 s on the main thread |

**Feature-state set before the source loads never applies** (corrected in round 2: this first said "before a tile
loads"). Labelling all 1,275,684 stream ids (every id in zoom levels 4 to 13)
right after the style loads, before any tile exists, left every line magenta for the whole run, including tiles that
loaded later during pans. Same on android-v13.7.1, which lacks #4919, so #4919 did not cause it. The same labels set
4 s later, once the tiles had loaded, coloured correctly (13.8.0). Round 2 showed the limit is the source, not
each tile: labels set when the source has loaded, before any tile, colour every tile that loads later. The `setGlobalStateProperty` timings
above come from the up-front run, so they were measured without states applied; round 2 measured it with labels.

**Labelling after tiles draw** (`querySourceFeatures` at most every 100 ms after a frame, the public late route): one
flash at first load (3.2 s, up to 2,530 px) and no flash during pans (one frame had 32 px of magenta, under the 40 px
limit). Pan frame gaps p50 16 ms,
p95 38 ms, max 175 ms.

**Cost of many states.** Labelling 1.28M ids takes 6.7–8 s in three runs and 17–24 s in two others (the emulator
was slower then), all on the app's main thread (the part that draws the screen). Reading the id list takes a further
0.8–1.3 s, once 8.5 s. With them all set, a day change still shows its first frame in 3 ms, but drawing every tile again takes
0.7–0.8 s, and one pan stalled 0.8 s. During that time lines show the old colour or the new one, never magenta.
Labelling only the ids in loaded tiles (the late route) keeps a full redraw at 9–16 ms. Labelling all ids 4 s after
load also flashed at first load (42 frames, up to 3,938 px) before the labels arrived: labelling everything later is
not flash-free either.

**Not measured:** the #4919 gain (the 13.7.1 after-load run stalled the emulator: 68 frames in about 50 s, and its
recording came back unreadable), CPU, zoom, and Mapbox.

### What this says
- Changing the day's colours by paint is instant (1–4 ms to the first frame) and never flashes, on web and phone.
  Global state is the same on the web (on the phone: see round 2). The whole style swap is far slower and drops every
  label.
- The flash risk is in labelling, not in the day change. Labels set after a tile draws flash at first load. (Round 1
  said no public Android hook gives a tile as it loads; that was wrong: see round 2.)
- Keeping only the loaded tiles' ids labelled is much cheaper than labelling all 1.28M up front.

## Round 2 (owner 2026-12-03)

The owner, answering round 1's question (which option the real app takes up), verbatim: "test more also we could think of mixed ways to approach problem maybe or think outside the box the goal is to test a lot here and get numbers with visual exaples of trade offs".

So round 1 picks nothing yet. Round 2 tests many more ways, mixed ways included, each with numbers and a picture of its
trade-off (screen captures or a short clip, side by side, of a pan and a day change). The same throwaway set-up
applies: a throwaway worktree and branch, removed after; only this ticket's text merges. Ideas to test, not a
limit:
- the open gaps from round 1: global state on the phone with labels set after load; a real phone; Mapbox (T1155); zoom;
  CPU; how much #4919 speeds up labelling;
- labelling each tile as it loads on the phone (any hook, native or patched), against labelling after it draws;
- mixed ways: for example a neutral colour (grey, not a wrong colour) until a tile is labelled, so first load never
  shows a false open or closed; labelling the tiles around the screen before they come into view; the day's colour in
  paint plus labels only for loaded tiles;
- both ways side by side (owner 2026-12-03, verbatim: "the app we could set gobal state once when data updates too. but on the website that wouldnt work so we could look at doing both options?"): on the app, global state set once when
  the data updates, not on every day change; on the website, its own way. Test each on its own platform, with numbers
  and pictures, and say where the two differ. Note for the test: round 1 ran `setGlobalStateProperty` on the web
  (maplibre-gl 6.19) and it worked there (new colour in 8–28 ms, no flash), so round 2 also checks what stops it on
  the website;
  the goal (owner 2026-12-03, verbatim: "what ever is fastest for website and then fastest for phones"): the fastest flash-free way on the website, and the fastest
  flash-free way on phones, picked on their own; the two may differ;
- other ways round the problem: colour from a small lookup the GPU reads (an image or a data source the style can
  index), a second source of small day-changing tiles drawn over the base, or anything else that keeps the tiles
  unchanged and never shows a wrong colour.

## Round 2 results (2026-12-03)

Same throwaway lab as round 1, new cases. Phone: MapLibre Native android-v13.8.0 Vulkan, Android emulator. Web:
maplibre-gl 6.19, headless Chromium, Apple M5 Pro. Each case: 6 day changes, 6 pans, 2 zooms (to 12.6 and back to 11).
Magenta means "no label yet" (a flash), except in the grey cases, where grey means it.

**Pictures.** `T1390-shots/phone-ways.png`: phone, left to right: labels per tile on an open day and a closed day (no
flash); labels after the tile draws, first load (wrong colour, from round 1); the same with a grey fallback, during a
pan (new lines grey for about 0.1 s); all 1.28M ids labelled, in the middle of a day change (half old, half new for
0.7 s). `T1390-shots/web-ways.png`: web, labels per tile on an open and a closed day; labels 80 ms late (wrong colour);
the same with a grey fallback.

### New ways tested
- **Labels per tile, on the phone, set natively.** Android has a per-tile hook: `MapView.addOnTileActionListener`
  fires when a tile is requested, before it loads, with its z/x/y. The real app already listens to it (the binding
  patch, T74 and T420: `MLRNVectorSource` reads the tile's ids from the PMTiles archive on a reader thread and sends
  them to JS, and JS sets the labels). The lab skips the trip to JS: it sets the labels on the spot, in native code,
  from a small index made ahead of time (z10 to z13 round the test area: 3,294 tiles, 300 KB). Whether the app's
  route through JS loses the race and flashes was not tested here. Not tried on iOS.
- **Labels when the source loads** (`addOnSourceChangedListener`), all 1.28M ids at once, before any tile.
- **Colour from the id alone** (`["%", ["id"], 12]` in the paint, no labels at all): a stand-in for labels baked into
  the tiles, as the fastest possible reference. Not a real option (the owner ruled baking out), only the yardstick.
- **Grey fallback**: a missing label shows grey, not a wrong colour.
- **Global state on the phone with labels**, as the owner's "set global state once when data updates".
- **The label map in global state, set once per data download** (owner 2026-12-03, verbatim: "what if the colors only change when updates happen very few weeks then when we download the updates could we set global state and color map?"): the
  id-to-label map goes into global state when an update downloads (every few weeks), and the paint reads each line's
  label from it (`["get", ["to-string", ["id"]], ["global-state", "labels"]]`), so no feature-state and no per-tile
  race. The day's lists still change by date, through global state or paint. Results in "The label map in global
  state" below.

### Phone (emulator)
| Labels | Day change by | First frame | Fully drawn | Pan frame gap p50 / p95 / max | Zoom gap max | Flash (wrong colour) |
|---|---|---|---|---|---|---|
| per tile on request | paint | 1–7 ms | 10–19 ms | 17 / 21 / 86 ms | 47 ms | none |
| per tile on request | global state | 1–8 ms | 8–46 ms | 17 / 23 / 115 ms | 38 ms | none |
| all 1.28M when the source loads | paint | 1–2 ms | 650–747 ms | 17 / 18 / 522 ms | 814 ms | none |
| all 1.28M when the source loads | global state | 1–2 ms | 676–722 ms | 17 / 18 / 489 ms | 502 ms | none |
| none, colour from the id (yardstick) | paint | 2–8 ms | 7–30 ms | 17 / 18 / 93 ms | 19 ms | none |
| none, colour from the id (yardstick) | global state | 1–3 ms | 10–17 ms | 17 / 18 / 58 ms | 31 ms | none |
| after the tile draws, grey fallback | paint | 1–2 ms | 10–12 ms | 17 / 18 / 62 ms | 20 ms | no wrong colour; grey for about 0.1 s on one pan (1,374 px) |

**How late can per-tile labels be?** The same per-tile case, with the labels held back on purpose after the request
(paint day change): at once or 16 ms late (about one frame), no flash; 50 ms late, 3 flash frames during pans (up to
1,905 px); 150 ms late, 13 flash frames, at first load and during pans (up to 1,954 px). So labels must land within
about one frame of the tile request. The app's route through JS (T74) is only flash-free if it is that fast; it was
not measured here.

Costs of labelling: per tile, 229 ids over 47–50 tile requests cost 7–16 ms in total, and reading the index 154–198 ms.
All 1.28M at once: 5.9 s on the main thread, plus 0.6–0.7 s to read the id list.

### Web
| Labels | Day change by | New colour on screen | Pan frame gap p50 / p95 / max | Flash (pans and zooms) |
|---|---|---|---|---|
| per tile (`sourcedata`, today's way) | paint | 11–23 ms | 8.3 / 10.2 / 11.5 ms | none |
| per tile (`sourcedata`) | global state | 9–32 ms | 8.3 / 10.2 / 11.0 ms | none |
| none, colour from the id (yardstick) | paint | 9–20 ms | 8.3 / 10.3 / 11.4 ms | none |
| none, colour from the id (yardstick) | global state | 9–31 ms | 8.3 / 10.2 / 11.1 ms | none |
| 80 ms late (control) | paint | 10–58 ms | 8.3 / 10.0 / 12.0 ms | 33 pan + 9 zoom frames, up to 723 px |
| 80 ms late, grey fallback | paint | 11–60 ms | 8.3 / 10.1 / 10.7 ms | grey instead: 33 pan + 10 zoom frames, up to 470 px |

Global state works on the website in this lab (maplibre-gl 6.19): nothing stopped it. If the real website has a reason
it cannot use global state, it was not found here.

### The label map in global state (the owner's idea)
The id-to-label map went into the style's global state before the map drew (as an app would after a download). The
day's lists then changed by global state or paint. No feature-state at all.

| Platform | Map size | Map ready at start | Day change (new colour) | Pan frame gap max | Flash |
|---|---|---|---|---|---|
| web | 36,233 ids (the test area) | 0.5 s (labels per tile: 0.05 s) | 119–183 ms | 49 ms | none |
| web | 1,275,684 ids (all) | 2.1 s | 0.45–0.72 s (paint: 0.59–1.1 s) | 1.0 s | none |
| phone | 36,233 ids | style loaded in 90 ms | first frame 10–270 ms; the map never reported a fully drawn frame after a change | 133 ms (p95 68 ms) | none |
| phone | 1,275,684 ids | style loaded in 1 s | the app crashed within 20 s, before the first day change (paint and global state alike) | — | — |

It never shows a wrong colour, but every change to global state makes MapLibre work out the whole layer again, and
each line looks itself up in the big map. So it is 10 to 50 times slower than labels per tile on the web, and on
the phone the full map crashed the app. The crash was in native code and its cause was not captured (memory is
likely, not proven). A map cut down to what is near the screen would be smaller, but then it needs updating as the
map moves, which brings back the timing problem that labels per tile already solve.

### What round 2 says
- **Website, fastest flash-free:** today's way already is: labels per tile from `sourcedata`, and the day's colours by
  paint or by global state (the same speed, within noise, and as fast as the yardstick). Nothing to change for speed.
- **Phones, fastest flash-free:** labels per tile from `addOnTileActionListener`, and the day's colours by paint or by
  global state, in place of today's whole style swap. The day change drops from seconds to 10–46 ms, close to the
  yardstick, with no flash on load, pans, zooms or day changes. The app already has the hook and reads the ids
  (T74); what would change is setting the labels in native code at the request instead of a round trip through JS,
  plus the same on iOS (not tested).
- **Labelling everything up front** is flash-free once the source has loaded, but it costs 6 s on the main thread at
  start and makes each day change take 0.7 s to redraw (half old, half new on screen) and pans stall 0.5 s.
- **Grey fallback** never shows a wrong colour, but grey lines still show briefly when labels are late. It is a cheap
  safety net under any way, not a fix.
- **The label map in global state** (set once per download): no flash, but slow on every change, and the full map
  crashed the phone app. Not a good fit at this size.
- **Paint against global state** (for the day's lists): the same speed on both platforms. Global state lets the day's lists change without
  touching the paint, which fits "set global state once when data updates".

**Paused (owner 2026-12-03):** the owner asked whether to pin the results until the mobile decision on Mapbox or
not (T1155). They are pinned: the phone way depends on that decision (the winning way uses MapLibre's tile hook and
its fast feature-state; Mapbox SDK v11 has no batch feature-state). The website way does not wait on it: today's way
stays. The check of the app's JS route delay is its own ticket, T1391.

**Not tested in round 2:** a real phone (emulator only), iOS, Mapbox (T1155), CPU, the #4919 gain, and two ideas from
the list: colour from a lookup image the GPU reads, and a second source of small day-changing tiles drawn over the
base. The emulator's recorder writes a frame only when the screen changes, so a flash shorter than one frame could be
missed on the phone; the web check reads every frame.

## Bounds
A throwaway app only: nothing in the real app changes here. The answer stays one function in `core/` whatever is
picked (AGENTS 23). Emulator and device runs go through `scripts/heavy.sh` (rule 18). Severity: research. Size: M.

## Owner

- [x] 2026-12-03 — After the profiling: which option, if any, the real app takes up (its own ticket). Answered
  2026-12-03, verbatim: "test more also we could think of mixed ways to approach problem maybe or think outside the box the goal is to test a lot here and get numbers with visual exaples of trade offs". Round 2 above.
- [ ] 2026-12-03 — After round 2: which way, if any, the real app takes up (its own ticket).
