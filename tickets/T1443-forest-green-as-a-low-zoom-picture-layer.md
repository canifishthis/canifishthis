# T1443 — Forest green as a low-zoom picture layer on both maps (the Windy way)

Status: OPEN — left (Claude): raster wash z0-10, served by our tile server

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1443 | Forest green as a low-zoom picture layer on both maps (the Windy way) | OPEN | — | raster wash z0-10, served by our tile server |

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
