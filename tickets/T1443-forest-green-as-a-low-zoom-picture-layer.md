# T1443 — Forest green as a low-zoom picture layer on both maps (the Windy way)

Status: IN PROGRESS (b012/4) — built on b012/4-forest; left: basemap rebuild without wood, promote + release the forest, phone pictures, device run

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1443 | Forest green as a low-zoom picture layer on both maps (the Windy way) | IN PROGRESS (b012/4) | b012/4-forest | basemap rebuild without wood; promote + release the forest; phone pictures; device run |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`,
`T1324-files/speed-c-d.md`.

## Why
The vector wood in the basemap is 64.4 MB; a z0-10 raster (256 px, 4-colour PNG) is 9.07 MB and is enlarged above
z10. Basemap 142.65 -> 77.87 MB. Owner on the blur: "the blur really didnt seem bad?" (edges ~100 m vs ~37 m today).

## Plan
1. Build `forest.pmtiles` from the basemap's wood/forest landuse (scratch: `size/scripts/raster.py` in the T1324
   follow-up; file `r-z0-10-256-pnga4`), drop wood/forest from the vector basemap.
2. Raster source + layer in `layers.source.json`, opacity 0 at z6 to `opacity.ground.cover` at z11 (same ramp as the
   vector wood; checked: forest interior pixel-identical to today at z11/13/14).
3. Tile server serves image archives: Android `PmTilesReader.kt` + `TileHttpServer.kt` (scratch change exists in
   wt-T1324-look, uncommitted), and the Swift twin (not done). Web loads it from our own host.
4. Themes: the colour is baked (#a0d9a0). Dark and colour-blind need their own raster (~9 MB each) or one alpha mask
   tinted per theme (Mapbox `raster-color` can; MapLibre cannot). Decide with pictures.
5. `ui` agent; web + phone pictures at the six spots, light and dark.

## Acceptance
Forest green on web + Android + iOS from our own server, all themes; size measured; C/D phone speed recorded
(Android 2026-12-06, `T1324-files/speed-c-d.md`: D jank 4-5% vs today 8-13%, p95 ~20 vs 22-34 ms, first render
unchanged; iOS after the Swift server change). Size: M. Depends: none (works with or without T1438).

## Owner
- [x] 2026-12-08 — Dark theme for the forest picture layer (web pictures Today | A | B | C at the lake district and lower
  Fraser, z11/z14, light / dark / colour-blind, shown in chat, batch 4) → "A: one file, dimmed (Recommended)": one 9 MB
  picture file; in dark the map engine greys and dims it to today's dark wood colour (raster-saturation -1,
  raster-brightness-max) on web and both phones. Light and colour-blind draw it as baked.

## Built (b012/4-forest, 2026-12-08, owner's option A)
- Pipeline: `pipeline/deliver/tiles/forest.py` (`python -m pipeline.deliver.tiles.forest`) reads wood + forest from the
  Protomaps source extract, clipped like the basemap (BC +5 km), z0-10, 256 px palette PNG of COLOUR #a0d9a0 with 4 alpha
  steps (coverage, 8x supersampled), via MBTiles + `pmtiles convert`. Released like the basemap: `data/release/forest/<id>/`
  + `tiles/forest.meta.json`; the manifest names `forest: {id, url, bytes, sha256}` (`release.manifest.forest_block`,
  refused when missing); the release id covers it only when named; rebase keeps it; publish plan + staging/prod upload
  scripts copy it beside the basemap (prod_prune does not list `release/forest/`: old ones stay until pruned by hand).
  `basemap.LANDUSE_DRAWN` no longer keeps `wood`/`forest`.
- Built through heavy.sh into the worktree's `data/generated/tiles-forest/forest.pmtiles` (not promoted): 2887 tiles,
  10.69 MB, tile type PNG, tile compression none, z2-10 (Pillow's PNG optimizer; the T1324 scratch used oxipng: 9.07 MB).
  Basemap without wood/forest, measured on today's z12 basemap: 156.7 -> 97.7 MB (-59.0); net about -48 MB.
- Style: source `forest` (`ground: true`, a raster of ours; `build-style` accepts it only from `pmtiles://<name>`), group
  `ground`, layer `forest`; tokens `shade.forest.saturation` / `shade.forest.brightness` (light, cvd 0 / 1; dark -1 /
  0.145). `forest.ts` puts it right over `landuse_park` when `TileEndpoints.forest` is named: opacity 0 at z6 to
  `opacity.ground.cover` at z11, `raster-fade-duration` 0; the satellite paths skip it; `landuse_park` no longer draws wood.
- App: manifest type (`pipeline/tools/emit/pack.py`), `Held.forest`, `diff`, `bigFiles` (label "Base map"), `sameSet`,
  `pointerFor`, `replaced`, offline sizes (counted in the basemap), `releaseTiles`; dev `forest.pmtiles` endpoint and
  `serve-tiles.mjs`.
- Phone tile servers (Kotlin + Swift): image archives (tile type 2 PNG, 4 WebP) served at `{y}.png` / `{y}.webp` with their
  Content-Type, the TileJSON naming the extension; other extensions 404; picture tiles never reported or replayed.
  Mac harnesses (`tools/build-harnesses.sh`), both twins: forest 10/166/339.png 200 image/png sha = the archive's, .mvt 404,
  absent 204, no id events; atlas .mvt unchanged.
- Pictures (web, MapLibre, full runtime style, headless Chrome): today (main) | built, light / dark / colour-blind, lake
  district + lower Fraser at z11/z14: interiors as today, edges soft, dark as today.
- Tests: `pipeline/tests/test_forest.py`, `test_basemap_filter.py`; `app/packages/map/src/forest.test.ts`,
  `app/tools/basemap-filter.test.ts` (baked colour = light wood; dark lands on the dark wood),
  `app/tools/tile-server-images.test.ts`, `packages/data/src/release.test.ts`, `core/src/install.test.ts`. Ten mutations
  (dark not greyed, placement, no-archive source, wood still drawn, diff, sameSet, kinds, holes, release id, rebase id)
  each failed a test.
- Left: rebuild the basemap without wood (with the trims' rebuild, `--accept-basemap`), promote `forest.pmtiles` and run
  `python -m pipeline.deliver.tiles.forest --release-only` before the next release (it refuses without one); phone
  pictures and the device run (Android + iOS, offline), iOS speed.
