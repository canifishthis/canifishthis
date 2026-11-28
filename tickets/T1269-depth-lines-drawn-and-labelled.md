# T1269 — Depth lines drawn and labelled, and the map key, on web and phone

Status: IN PROGRESS — lane `feat/T1269-depth-lines-drawn` (finish-up chat, depth app lane); parent T201.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1269 | Depth lines drawn and labelled, and the map key, on web and phone | IN PROGRESS | — | style layers on `depth_contour`, number labels, key rows, tests, pictures; the survey tint (item 8, `feat/T1269-depth-tint`): the app_reads row; second reviews and the PRs |

Source: the owner's ruling 2026-11-28 that the Province's vector lake depth lines go IN 0.10.0, drawn on web and on the
phone apps; plan `DEPTH-IN-0100-SCOPE.md` (planning chat notes, T1188/) work items W5 and W7. Parent: T201.

## Work
1. **The tile contract (fixed by the main chat; the data lane builds it).** Atlas source layer `depth_contour`: a line
   layer, attributes `item` (the lake's item id), `depth_m` (a number, metres) and `index` (true on every 10 m line),
   minzoom 11. The OLD source layer `contour` stays empty for ever: installed 0.9.0 apps draw it with no numbers and no
   credit, so nothing is ever written into it.
2. **The style** (rule 28: only `layers.source.json`, then `pnpm style:build`). The `contour` layer is re-pointed to
   `depth_contour` and split in two: `contour` (the lines between the 10 m ones) and `contour_index` (the 10 m lines, heavier), both from z11: the TILES decide each line's minzoom and `index` on the chart's native unit (a feet chart's lines are 3.048 m, 15.24 m), so no style rule reads a depth value. Each carries a line-placed label of `depth_m` in metres with at most one decimal ("10 m", "15.2 m"), numbered from z12 (index) and z13 (the rest). The style compiler gets a label `suffix` option. Tokens: `color.contour.line`,
   `color.contour.label`, `width.contour`, `width.contour.index`.
3. **Colours** start from the planning chat's proposal D2 (T1189 prototype, round 2: navy and burnt orange for the Depth
   colouring's "contours traced" and "sheet only"). It is a proposal the
   owner judges on the staging site: tokens only, easy to change. The contrast tests hold on every basemap look and are
   not loosened. TRUE ABOUT THE STOCKED COLOURS (measured, review): D2 was chosen apart from Stocked on the light map only; across modes (never on one screen) the colour-blind digitised navy is dE 3.3 from `color.stock.season` and, in dark, the sheet orange sits 0.7 from `stock.decade` for the worst reader. Inside the Depth colouring the three states are held apart (dark digitised `#6F7FFF`, 24.6 normal / 22.3 worst from the plain dark lake; test `status-colours-distinct.test.ts`).
4. **The switch.** Today's: the layer switch "Depth contours" (`overlay.contours`, no data gate) draws the lines; the water
   colouring "Depth" (`water.depth`) stays grey ("Coming soon: no data yet") until a release carries `lake-facts`
   (`lakes/1`) with `surveyed` > 0 (item 8). The lines draw without it. T1189's restructure is NOT settled and not built here: the mode's
   data and layers are separate from where its switch sits.
5. **The map key** rows for a depth line and for the heavier 10 m line (`core/src/mapKey.ts`, `MapLegend`), whole strings.
6. **Native**: the same style, no platform code (rule 34a); verified through the native style path and the parity tests.
7. **The lake card's depth facts** ("Deepest line: 42 m, surveyed 1974, chart 00153501") are NOT built: a proposal in
   the lane report (T634's Lake tab is postponed; the bundle `chart` table has no writer).

8. **The survey tint (second half; planning D5, a proposal the owner judges, lane `feat/T1269-depth-tint`).** The
   Depth colouring lights from the release file `lake-facts` (`lakes/1`), written by ONE writer
   (`pipeline/deliver/lake_facts.py` `make`, the `lake_facts` step of `deliver all`, before the release; also the mini
   chain): `digitised` = exactly the lakes whose depth lines the tiles draw (T1268's `lake_facts.json` beside the
   tiles' placed set, `placed_home`, after `require_current`; a lake with no drawn line is not digitised); `sheet` only
   from an accepted chart match (`CURATED.bathymetry.matches`: absent, so none; the day it appears the writer refuses
   until taught its rows); stocking none (`STOCKING_FEED` None: T200 is the next version; no as-of day). Off by one
   constant: `SURVEY_TINT_SHIPS` (mutation pin). Size gate 100,000 B gz (the old slot's).
   **0.9.0 (D4):** apps up to 0.9.0 read a file named `lakes` and would light their Depth colouring with no depth
   credit, so the name is retired from the contract and the facts ship as `lake-facts`: 0.9.0's `readsRelease` passes
   a file it does not know, its loader never asks for it, `app_gate.needs` asks nothing of any app, so `minAppVersion`
   does not move (proved on tag v0.9.0's code; `test_lake_facts_t1269.py` on ours). OPEN: `app_reads --check` fails
   (the 0.9.0 row no longer equals what the code reads); the main chat chooses how the row moves (lane report).
   **Words (honest default; a look question):** a plain lake may have a paper chart nobody has placed, so it reads
   "No depth lines", never "Not surveyed": legend "Depth lines drawn" / "Chart only, no lines drawn" / "No depth
   lines. Streams and wetlands draw plain: depth lines are for lakes only."; key "Depth lines" / "Chart only" /
   "No depth lines"; the switch's note "Which lakes have depth lines". The credit is T1270's (drawn on the
   `surveyed` mode: pinned). Colours are the reviewed T1269 tokens, unchanged.

   **Review follow-ups (11-28, PROPOSALS for the owner's look).** (a) The file is read ONLY when asked: the Layers sheet
   open, or a kept lake colouring (`wantsLakeFacts`); a fresh start asks the release for nothing; until it answers the
   Depth tile says "Checking", never "No data yet". (b) Four states, four words: no file in the release = "Coming soon"
   + the waiting line (the one legitimate no-data); a file that is there and cannot be read (malformed, other handles) =
   "Could not load" + "... could not be read. That is a fault, not missing data." (and reported); no silent fallback.
   (c) Web and phone are ONE Shell (`apps/mobile` exports the web build): one load path, `useLakeColour`, handed to both
   map renderers (`MapProps.lakes`). (d) The Depth key hides "Chart only, no lines drawn" until the loaded release has a
   `sheet` lake (`LakeFacts.sheets`, none today; the row comes from the DATA); `releaseHasDepthTint` is the one selector
   the Info picker's Depth segment will read. (e) A manifest naming a file `lakes` is refused at run time
   (`manifest.manifest`).

## Acceptance
- `pnpm style:build` clean; `app/fixtures/map-style/composed.json` regenerated; the golden, valid, spec, parity,
  layer-order, one-section-layers, tile-contract, colouring, layers, legend and contrast tests pass.
- Pictures of the look (web, phone width and desktop, light and dark) from a synthetic tile.
- Not verified until real tiles exist: the look on real lakes, a real phone.

Depends: the data lane's `depth_contour` tiles (for real pictures only). Size: S. Owner: no (the colours are judged on
the staging site; see the lane report). Default: D2 colours.
