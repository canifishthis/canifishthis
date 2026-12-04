# T1390 — Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour

Status: OPEN — round 1 written below; round 2 (more tests, mixed ways, pictures of the trade-offs) next (owner 2026-12-03)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1390 | Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour | OPEN — round 1 written below; round 2 (more tests, mixed ways, pictures of the trade-offs) next (owner 2026-12-03) | — | round 2: test more options, mixed and new ways, with numbers and pictures of each trade-off (owner 2026-12-03); then the owner picks |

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

**Feature-state set before a tile loads never applies.** Labelling all 1,275,684 stream ids (every id in zoom levels 4 to 13)
right after the style loads, before any tile exists, left every line magenta for the whole run, including tiles that
loaded later during pans. Same on android-v13.7.1, which lacks #4919, so #4919 did not cause it. The same labels set
4 s later, once the tiles had loaded, coloured correctly (13.8.0). So on the phone the labels must be set after a
tile loads, which is what the web engine already does through its tile event. The `setGlobalStateProperty` timings
above come from the up-front run, so they were measured without states applied. They still need a run with labels
set after load.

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
  Global state is the same on the web. On the phone it is fast to call, but no run shows it colouring correctly yet:
  that needs a run with labels set after load. The whole style swap is far slower and drops every label.
- The flash risk is in labelling, not in the day change. On the phone, labels set before a tile loads are lost, and
  labels set after it draws flash at first load. A flash-free phone path needs labels set as each tile loads; the
  lab found no public Android hook that hands over a loaded tile's ids (the web engine has `sourcedata` with the tile).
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

## Bounds
A throwaway app only: nothing in the real app changes here. The answer stays one function in `core/` whatever is
picked (AGENTS 23). Emulator and device runs go through `scripts/heavy.sh` (rule 18). Severity: research. Size: M.

## Owner

- [x] 2026-12-03 — After the profiling: which option, if any, the real app takes up (its own ticket). Answered
  2026-12-03, verbatim: "test more also we could think of mixed ways to approach problem maybe or think outside the box the goal is to test a lot here and get numbers with visual exaples of trade offs". Round 2 above.
- [ ] 2026-12-03 — After round 2: which way, if any, the real app takes up (its own ticket).
