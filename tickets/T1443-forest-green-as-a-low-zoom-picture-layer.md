# T1443 — Forest green as a low-zoom picture layer on both maps (the Windy way)

Status: PARTIAL (left (Claude): the basemap rebuild that ships it, rc.6) — the owner's 2026-12-14 pick E (small wood pieces dropped, basemap 118.5 -> 89.7 MB) is in the build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1443 | Forest green as a low-zoom picture layer on both maps (the Windy way) | PARTIAL | 743e68c7b | the basemap rebuild with cut 8 (rc.6) |

Release: this release
Affects: data, both apps

**2026-12-14: the picture layer is no longer the plan.** The owner re-explored the forest options and picked E: the
vector wood stays (colours as today), its small pieces go (`basemap_grid.WOOD_CUT`, cut 8 of `basemap.py`). Measured
in [forest-options.md](T1443-files/forest-options.md). Branch b012/4-forest is kept for reference only.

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
- [x] 2026-12-14 — Re-explore the forest colour options (owner, verbatim: "We want to reexplore the forest color options
  too. Maybe in a new chat?"; from T1576, where the basemap's land and forest fills are 48 % of its z12 bytes)
- [x] 2026-12-14 — What the options cover (dialog: all forest choices / only the colour / only dark and colour-blind
  / picture vs vector by size) → owner, verbatim: "all with simplified vector too". Claude's reading: 2-4 whole
  options, each setting the green, its strength, dark and colour-blind, and how the forest is drawn (sharp vector,
  the 9 MB picture, a sharper picture), and one of them a simplified vector forest (T1468's first idea); each with
  its basemap MB; web then phone, light and dark, the same spots.
- [x] 2026-12-14 — Which forest look ships (web pictures Today | A simplified vector 88.1 MB | B simplified, deeper green
  88.1 | C picture layer 77.3 | D picture, deeper green 77.3, light and dark) → owner, verbatim: "Simplified changes some
  stuff in a way it looks janky like the one image where it is jagged looking?"
- [x] 2026-12-14 — Shape, after the jagged-look picture (Today | A | E edges as today 89.7 MB | edges as today, smaller
  pieces 96.0 MB) → "E: edges as today (Recommended)"; and the green → "Today's green (Recommended)". Claude's note:
  the 89.7 MB file he saw keeps the lower zooms' edges; at z12 the wood edges move by at most ~1 px (it re-simplifies
  them at 2.5 units, the build's own below-z13 tolerance). Edges with no vertex moved at all would be 96.1 MB. Told
  to the owner the same day.
- [x] 2026-12-14 — Keep E after two changes (rc.6 no longer tonight, so the picture layer was possible again; the 89.7 MB
  file moves z12 wood edges by up to ~1 px, edges untouched would be 96.1 MB) → "Keep E, 89.7 MB (Recommended)".
  Merged in #944 (743e68c7b).
- [x] 2026-12-08 — Dark theme for the forest picture layer (web pictures Today | A | B | C at the lake district and lower
  Fraser, z11/z14, light / dark / colour-blind, shown in chat, batch 4) → "A: one file, dimmed (Recommended)": one 9 MB
  picture file; in dark the map engine greys and dims it to today's dark wood colour (raster-saturation -1,
  raster-brightness-max) on web and both phones. Light and colour-blind draw it as baked.

## Moved to 0.12.1 (owner 2026-12-08)

Owner: "if we pushed forest picture layer back to 0-.12.1 could we speed this up? because i think we could wait on it since it isnt perfect anyways". The build is done on branch `b012/4-forest` (61090690f layer on both maps, wood leaves the basemap; 1e8784f64 golden style); it was not merged into batch 4. 0.12.0 keeps the vector wood, so the first download stays above 212 MB. See T1468 for a sharper look in less space.
