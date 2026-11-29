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

8. **The survey tint (lane `feat/T1269-depth-tint`, merged at the 0.10.0 cut).** The release file `lake-facts` (`lakes/1`), ONE writer (`pipeline/deliver/lake_facts.py`): `digitised` = exactly the lakes whose depth lines the tiles draw; `sheet` only from an accepted chart match (none today); off by one constant, `SURVEY_TINT_SHIPS`. The name `lakes` is retired (apps up to 0.9.0 read it and would tint with no credit); a manifest naming it is refused; `minAppVersion` does not move. The file is read only when asked; "Checking", "Could not load" (a fault, reported) and "Coming soon" (no file) are different words. Since T1288 the tint and lines draw on the Info map only (the Info picker's Depth segment, its own state, never saved); the credit is the map's © entry. Full text: fdb0ab486.

## Acceptance
- `pnpm style:build` clean; `app/fixtures/map-style/composed.json` regenerated; the golden, valid, spec, parity,
  layer-order, one-section-layers, tile-contract, colouring, layers, legend and contrast tests pass.
- Pictures of the look (web, phone width and desktop, light and dark) from a synthetic tile.
- Not verified until real tiles exist: the look on real lakes, a real phone.

Depends: the data lane's `depth_contour` tiles (for real pictures only). Size: S. Owner: no (the colours are judged on
the staging site; see the lane report). Default: D2 colours.
