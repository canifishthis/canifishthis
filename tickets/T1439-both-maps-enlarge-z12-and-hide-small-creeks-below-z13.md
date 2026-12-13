# T1439 — Both maps enlarge z12 past its top and keep small creeks hidden below z13

Status: IN PROGRESS — left (Claude): same-place pictures on web MapLibre and both Mapbox phones, on rc.3; the style and the z12-top archives are done; merged #669 #670

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1439 | Both maps enlarge z12 past its top and keep small creeks hidden below z13 | IN PROGRESS | — | Claude: same-place pictures on web MapLibre and both Mapbox phones, on rc.3; the style and the z12-top archives are done |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Plan
1. In `app/packages/map/style/layers.source.json` (AGENTS 28) the atlas and basemap sources get maxzoom 12 so both maps
   enlarge z12 at z13+; `pnpm style:build`. The `mus` (12) and basin (7) sources stay as they are.
2. Small creeks keep today's look: hidden below z13 by a style filter on what T1438 puts in the tiles. Owner
   2026-12-06, asked "At z12 every option shows all the small creeks; today they first appear at z13": "Hide until
   z13 (Recommended)" (they stay in the file).
3. `ui` agent (ui-change skill); web + phone pictures at the six T1324 spots, today vs new, at z11/z12/z13/z16.

## Acceptance
Both maps draw from z12 tiles at z13-z16 with no blank tiles; z12 creek density matches today's z12 in the pictures;
style tests pass. Size: S. Depends: T1438 (same release).

## Built (lane B, 2026-12-06)
- `layers.source.json`: the `atlas` source has `maxzoom` 12 (`mus` 12, `basins` 7 as before; the basemap source takes
  `BASEMAP_MAX_ZOOM` in `runtime-style.ts`). Every layer drawing an atlas source-layer that carries the T1438 markers
  (23 layers) has `["any", [">=", ["zoom"], 13], ["!", ["has", "lt"]]]` in its `filter` (joined with `all` to the layer's own
  filter); `stream` (its names read `stream_name`), `depth_band` and `depth_band_fine` also have
  `["any", ["<", ["zoom"], 13], ["!", ["has", "le"]]]`. The `style.json` this makes is the one both engines read.
- Pictures `T1439-files/web-<spot>-z<11|12|13|16>.jpg`: left today (main, z13 tiles), right new (z12 tiles, this style), the
  full runtime style in MapLibre (headless Chrome), 6 T1324 spots. `web-lakes-z12-*.jpg`: z12, `lt` lakes hidden (the rule)
  against shown, for the owner to decide later.
- Seen: z13 and z16 draw the same as today, no blank tile, no seam band; z12 creek density as today's z12 (the top pass is
  cut on a finer grid, so a creek bends a little more). NOT the same as today at z12: the basemap (T1438 puts z13 content
  in its z12 tile) draws trails and minor roads and their names that today first appear at z13; no marker in the basemap
  tile to hide them by (only named lines carry `min_zoom`), so a style rule by road kind is the way if the owner wants it.
- Not done: phone pictures (Mapbox, Android and iOS): the style is the same `style.json`, but a picture needs a new APK
  and an iOS build, each with the scratch archives on the device.
- Lake link (coordinator check): `T1439-files/lake-link-options.jpg` (today | option 1 `lt` lakes shown at z12 | option 2 link
  line back, mocked by drawing today's z12 link lines over the new tiles; rows z11/12/13; spot -121.654, 51.757, a creek
  through tiny lakes near Helena Lake) and `lake-link-gap-z12.jpg` (zoomed). With lakes hidden and no link line the creek has a
  gap of a few pixels at each tiny lake at z12 (today's 2-point link lines are not in the new atlas); both options close it.

## Review fixes (2026-12-07)
- The source `maxzoom` 12 and the 23 hand-written filter clauses are gone from `layers.source.json`. Both sources take
  their archive's header (T1438 review: main must draw today's z13-top archives and the z12-top ones), and one step,
  `app/packages/map/src/markers.ts` `withMarkers`, ANDs the `lt`/`le` clauses into EVERY atlas layer in `runtimeStyle`,
  by source-layer as `tile-contract.json` lists them (`STYLE_META.markers`, from `build-style.mjs`, which refuses a hand
  copy). The runtime-built layers (selection rings, gear marks, closed cue, issue, no-access, runs, bank halves, veil,
  route arrows) missed them before. `lab.ts` no longer copies the stream filter.
- `app/tools/T1439.markers.test.ts`: every atlas layer of `runtimeStyle` and `nativeStyle` hides an `lt` feature below
  z13 and an `le` one from z13, and draws it otherwise as the same feature unmarked (a generated-only mutation fails it).
