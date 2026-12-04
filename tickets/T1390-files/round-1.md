# T1390 — Painting options lab, round 1 (2026-12-03)

Round 1 of T1390 (`tickets/T1390-painting-options-profiling-app.md`); round 2 is `round-2.md`. Throwaway lab, never
merged. Round 2 corrected two claims here: see its results.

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
