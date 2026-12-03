# T1390 — Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour

Status: OPEN — not started; it follows T1389's findings (owner 2026-12-03)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1390 | Profile the painting options in a throwaway test app, and check that no water flashes the wrong colour | OPEN — not started; it follows T1389's findings (owner 2026-12-03) | — | the T1389 chat (owner 2026-12-03) builds a small throwaway app in a throwaway worktree, runs each option on it (MapLibre first), measures it, and checks for flashes; the owner then picks |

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

## Bounds
A throwaway app only: nothing in the real app changes here. The answer stays one function in `core/` whatever is
picked (AGENTS 23). Emulator and device runs go through `scripts/heavy.sh` (rule 18). Severity: research. Size: M.

## Owner

- [ ] 2026-12-03 — After the profiling: which option, if any, the real app takes up (its own ticket).
