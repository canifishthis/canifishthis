# T1390 — Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour

Status: POSTPONED — rounds 1 and 2 done (2026-12-03); waits on the Mapbox-or-not decision for mobile (T1155)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1390 | Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour | POSTPONED — rounds 1 and 2 done (2026-12-03); waits on the Mapbox-or-not decision for mobile (T1155) | — | paused until the mobile map decision (T1155); then the phone way is picked; left: a real phone, iOS, Mapbox, CPU; the app's JS route delay is T1391 |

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

## Results (full write-up: `docs/research/T1390-map-painting-lab.md`, pictures: `T1390-shots/`)
Two rounds, 2026-12-03, in throwaway worktrees (removed). The owner's answers between them are in the write-up and
under "## Owner".
- **Website, fastest flash-free:** today's way. Labels per tile from `sourcedata`, the day's colours by paint or by
  global state (the same speed): new colour in 9–32 ms, pans and zooms at 120 fps, no flash.
- **Phones, fastest flash-free:** labels per tile set at the tile request (`MapView.addOnTileActionListener`), in
  native code, then paint or global state, in place of today's whole style swap (5.5–13.5 s): day change 7–46 ms, no
  flash. Labels 50 ms late or more flash. The app already listens to that hook but labels through JS (T74); that
  delay is T1391.
- **Ruled out:** the whole style swap (seconds, drops every label); all 1.28M ids labelled up front (6 s at start,
  0.7 s per day change, 0.5 s pan stalls); the label map in global state set per download (no flash, but 10–50x
  slower on web, and the full map crashed the phone app). A grey fallback is a safety net, not a fix.
- **Corrected from round 1:** labels set before the source loads are lost (not "before each tile"); Android does have
  a per-tile hook.
- **Not tested:** a real phone, iOS, Mapbox (T1155), CPU, the #4919 gain.
- **Postponed (owner 2026-12-03):** pinned until the mobile decision on Mapbox or not (T1155); the website way does not
  wait.

## Bounds
A throwaway app only: nothing in the real app changes here. The answer stays one function in `core/` whatever is
picked (AGENTS 23). Emulator and device runs go through `scripts/heavy.sh` (rule 18). Severity: research. Size: M.

## Owner

- [x] 2026-12-03 — After the profiling: which option, if any, the real app takes up (its own ticket). Answered
  2026-12-03, verbatim: "test more also we could think of mixed ways to approach problem maybe or think outside the box the goal is to test a lot here and get numbers with visual exaples of trade offs". Round 2 above.
- [ ] 2026-12-03 — After round 2: which way, if any, the real app takes up (its own ticket).
