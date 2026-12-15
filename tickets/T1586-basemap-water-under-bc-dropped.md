# T1586 — The basemap's own water inside B.C. dropped under the province map's waters

Status: DONE — c+f+g #962 (c9ed723e7), d option C #969 (78c94bae4); the rc.6 data build makes the file

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1586 | The basemap's own water inside B.C. dropped under the province map's waters | DONE | merges c9ed723e7 (#962), 78c94bae4 (#969) | — (the rc.6 data build is the release chat's) |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

Owner's idea, verbatim: "Could maybe drop the province map streams and lakes?"; picked: "Drop basemap's copy
(Recommended)". The province map's coloured streams and lakes stay (they are the answer anglers tap).

## Work
1. Measure: the basemap `water` layer is 18.1 MB (z12 8.9). Size what lies inside B.C. under the province map's lakes and
   stream polygons; the ocean and water outside B.C. stay. Estimate up to ~12 MB, not measured.
2. Check every place the basemap water still shows alone: satellite mode (`on-imagery.ts`, `water-copy.ts`), the web
   (MapLibre), tidal water, the corridor layers placed by the `water` layer (`native/corridorStyle.ts:87`), look-a.
3. The cut goes in the basemap build (`pipeline/deliver/tiles/basemap*.py`); shots in the app, web first then phone.

## Measured 2026-12-15 (lane wt-t1586; on top of forest E, basemap 89,720,185 B)
The base is the E file made by `basemap_grid.WOOD_CUT` (identical bytes to the T1443 chat's `e-real.pmtiles`; a plain
re-encode gives 89,720,142). Every size is the whole file, re-encoded the way the build's last pass does (gzip 6).

What is left of the basemap's water inside B.C. after T1440 (inland lake polygons already gone): river areas
(`water`/`river` polygons, 12.0 MB of tile bytes before gzip over z7-12), river lines (`river`, z9+, 5.4 MB), the ocean
(stays), reefs. Per fragment, the share under the province map's water at the same tile (atlas `lake` polygons, `stream`
lines within 2 px): river POLYGONS are almost never under it (z12: 49 of 45,500 at 0.9 or more), because the province
map draws rivers as lines. River LINES mostly are (z12: 11,600 of 17,600 at 0.9 or more). So the ~12 MB estimate does
not hold: only the lines are removable.

| cut | basemap MB | saved |
|---|---|---|
| today (E) | 89.72 | |
| river lines and polygons at 0.99 or more under the atlas | 88.78 | 0.94 |
| river LINES at 0.9 or more under the atlas (option B) | 87.68 | 2.04 |
| lines and polygons at 0.9 or more | 87.35 | 2.37 |
| lines and polygons at 0.5 or more (option C) | 85.92 | 3.80 |

Step 2, where the basemap water shows alone: the satellite mode draws imagery over the whole basemap
(`on-imagery.ts` only fades OUR fills; `water-copy.ts` copies the atlas's lines, not the basemap's); the web MapLibre
and the phone share one style, so both change alike; tidal water is the atlas's `tidal_water` over the basemap ocean
(ocean stays); the corridor layers are placed by the first ATLAS water layer (`corridorStyle.ts` `isWater`), not by the
basemap `water` layer, but a saved corridor's plain ground copies the basemap `water` layers (`corridorGround.ts`
`GROUND_LAYERS`), so the cut reaches it the same way; look-a draws the atlas. Where it shows: the atlas's lake and stream
polygon fills are 0.6 opaque over the basemap water, and the basemap river line (z9+, up to 12 px) is wider than the
atlas line of a small stream, so a pale OSM-only channel stub or halo disappears. In shots (web, today | B | C, atlas
unchanged, Cheakamus, Revelstoke, Vedder, Skeena at z10/12/14, light) at most 0.25 % of a shot differs by more than
24/255 (0.57 % at more than 3/255): thin pale side-channel stubs go. That is a look change: 34d, owner picks.
Pictures (chat, not git): `/private/tmp/claude-502/s/933146254675/scratchpad/b/water-shots/{today,B,C}/` and
`montage-cheakamus-z14.png`. Phone shots not taken (the pick is pending).

STOPPED here: no water code is shipped. After a pick: a step after the atlas build (the basemap build depends on no
atlas today, so this is a second pass over the shipped basemap with the atlas beside it), then phone shots.

## T1585 item 2 numbers (built here, PR in the report)
Roads and boundaries of the top zoom (z12) 8192 -> 2048 (`basemap_grid.TOP_SHIFT`): 89.72 -> 84.35 MB, -5.37. Properties no
style layer reads (`UNREAD_PROPS`): -0.09 more; together 84.26 MB, -5.46 (the 7.2 estimate was 1.7 short: it counted
the pre-E file and more properties). Render gate (`basemap-shots.mjs`, 7 places, z10/12/14/16, light and dark): worst 1.02 %
(z16, Prince George), nothing over 0.03 % at z14 and under: roads edges move up to 1.5 m. Both are in the last
re-encode of the build, so no new source stage; a full build is still to be run for the rc.6 data.

## Owner 2026-12-15 (34d, from T1587's pick list, PR #964), verbatim
- c roads/boundaries z12 2048: "A: Cut (Recommended)"; g basemap buffer 8 on forest E: "A: Cut (Recommended)"; f earth off:
  "A: Earth off, island names kept (Recommended)". All three are in #962 (`basemap_grid` cuts 9, 11, 12; the app half of f is
  `look-a.ts` `quieterGround`: the `background` layer takes `color.ui.basemap.ground`, the earth fill's own token).
- d (the water of this ticket, options B and C): "Drop all maybe?" (the coordinator's words for it: every basemap river/stream
  water inside B.C. dropped, ocean and water outside B.C. kept, lakes already gone per T1440).

## c + f + g together, whole file, on top of E (measured 2026-12-15 with the shipped code, `requantize_archive`)
89.72 MB (E) -> 73.57 MB: -16.15 MB (c -5.37, unread properties -0.09, f about -7.4, g about -3.5, less what overlaps).
- f exact: the render gate (`basemap-shots.mjs`, 7 places, z6/8/10/12/14, light, dark, cvd) against the earth-polygons-off file
  with the new background: 105 shots, worst 0.000 %; at z12 every pixel equal but isolated ones off by 1/255. The
  test `look-a.test.ts` holds background colour == earth fill == the token, per theme. Outside B.C. the background now shows under the
  outside mask in the earth colour instead of #cccccc (the mask covers it at 0.5-0.72; opaque and unchanged zoomed out).
- g seam-free: g alone (light, z12/z14, 14 shots): 0.33 % of pixels differ at most, by 14/255 at most, spread over the shot,
  none on a tile edge line; c+f+g together: nothing over 0.03 % at z14 and under. c: z16 up to 1.02 %.
- Phone: no phone shot yet. The phone reads the basemap from a release; this one is not promoted, so the phone would show today's
  file. To do when the rc.6 data is built (n1_pixel_mapbox, reinstall only).

## d "drop all": measured, side build only, NOT shipped
Every basemap `river` line and `water`/`river` polygon whose first point is inside B.C. dropped, on top of c+f+g:
73.57 -> 62.59 MB: -10.98 MB. Montage (web, app style, atlas unchanged, today (c+f+g) | drop all, Cheakamus, Revelstoke, Vedder,
Skeena at z10/12/14, light): `/private/tmp/claude-502/s/933146254675/scratchpad/b/d-shots/montage-today-vs-dropall.png`
(per-place PNGs beside it). It is a visible look change, not stubs: the wide river areas the province map draws as a
line (Skeena at Terrace, the Columbia at Revelstoke, the Chilliwack braids) lose their pale water, shots differ by up to
24 % of a shot (>24/255, z14 Skeena). Needs the owner's word on that picture before any code.

## Owner 2026-12-15, the last two answers (verbatim option labels)
- Border tint (f's outside-B.C. background, shown at Golden, Crowsnest, Osoyoos, Stewart): "A: Fine, ship f (Recommended)".
- Water (after the drop-all montage): "A: Only what lies under (Recommended)" = option C: river lines and river polygons at
  least half under the atlas's water, nothing else.

## Option C built (`basemap_under.py`, cut 13)
Measured on the whole file on top of c+f+g (73,570,953 B): 70,633,208 B, -2.94 MB (26,473 fragments). On E alone it was
-3.80 MB; the buffer and grid cuts already took part of it. Montage today (c+f+g) | C (web, app style, atlas unchanged,
Cheakamus, Revelstoke, Vedder, Skeena at z10/12/14, light): wide rivers keep their water (Skeena at Terrace, Columbia at
Revelstoke, Chilliwack braids as today); at most 0.17 % of a shot differs by more than 24/255 (thin OSM-only stubs). The pass
runs last in `basemap.main` from `--atlas` (default the tiles dir's; `--no-under-atlas` skips it, a missing atlas refuses). The
rc.6 data build makes the file; the basemap id moves with the atlas it was cut under.
