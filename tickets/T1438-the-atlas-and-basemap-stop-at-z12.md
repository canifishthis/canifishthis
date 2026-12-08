# T1438 — The atlas and basemap archives stop at z12 (the map enlarges z12 beyond it)

Status: OPEN — left (batch 4, `b012/4-tiles`): build both archives z12-top beside the live ones (commands below), then promote the pmtiles + sidecar; the app (#669) reads each archive's top zoom, so it needs no change at the promote

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1438 | The atlas and basemap archives stop at z12 (the map enlarges z12 beyond it) | OPEN | — | build both archives z12-top, beside the live ones |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
z13 is 256 MB of the 434 MB of tiles. A z12 top pass that carries every feature (per-feature minzoom capped at 12,
TOP_DETAIL 11 = today's ~3 m ground grid) loses nothing: atlas 207.3 -> 147.18 MB, basemap 226.8 -> 170.23 MB (-117).

## Plan
1. `pipeline/deliver/tiles`: the top zoom becomes 12 with TOP_DETAIL 11 and minzoom capped at 12 (scratch recipe:
   `T1324-files/measure/z12build.py`); basemap z0-11 as today + z12 cut from Protomaps z13 content (`measure/bm12.sh`).
   Built beside the live archives (AGENTS 17), through heavy.sh.
2. Fix the seam bands: the scratch z12 basemap drew translucent fills twice where tile buffers overlap (light green
   lines along tile edges in A/B at z12-13, visible in the picture). Clip fills to the tile or drop the fill buffer.
3. Keep the small-creek look: the tiles carry what T1439 filters on (the original minzoom or `ord`); measure its bytes.
4. Run `T1324-files/measure/ids.py` against the live build: no stream, lake or wetland id missing at z12 vs today's z13.

## Known differences (none is a lost stream)
- 27,360 `lake_link` route pieces exist today only below their lake's zoom (maxzoom 5..12); at z12 the lake now shows
  where today's z12 drew the link line. Today's z13 has none of them either.
- 3 stubs (719318, 757867, 1474649; ord 3/3/5) exist today only at z11: check why in the current build while here.
- One basemap `minor_road/rest_area` in today's tile 12/690/1384 only.

## Acceptance
Both archives z12-top; ids proof clean against today's z13 with the three lists above explained; no seam bands in
web + phone pictures at z12/z13; the tile/data pairing check passes. Speed (emulators, Mac GPU): Android pan jank at
z13 2.2% vs today 12.4%, first full draw z16 656 vs 408 ms (one cell; today ran first); iOS sim unchanged.

Size: M. Depends: ships with T1439 (the style must enlarge past 12) in one release.

## Built (lane A)
- Atlas 148.57 MB (ticket 147.18; +1.4 MB), basemap 156.77 MB (ticket 170.23; -13.5 MB: clipping drops buffer
  duplicates). Marker: `lt:1` on every feature the ladder first draws at z13 (1.07M streams, 266k lakes, ...), `le:1`
  on stream_name/depth_band drawn up to z12 only; about 1.6 MB. Style rule for T1439: hide `lt` below z13, `le` from z13.
- ids: new z12 holds every id of today's z13 (0 missing for stream, lake, wetland). The 3 stubs are 1.9-2.4 m lines
  tippecanoe drops at z12 and the top pass (sub-grid), kept only in the z11 pass.
- Seam: decoded z13 tiles carry buffers, re-tiling doubled fills (area sum/union 1.10-1.63). Fix: `basemap_top.py`
  clips each tile to its box; now ~1.000.

## Owner answers 2026-12-07

- Lake-link gap at z12: option 2. Tiny lakes stay hidden at z12; the lake_link pieces go back into the z12 tiles, tagged to show only below z13 (picture: T1439-files/lake-link-options.jpg).
- Trails and minor roads now in the z12 basemap: keep them at z12 (no hiding rule).

## The rebuild (batch 4, `tickets/T1411-files/batches.md`): build to a scratch `--out`
Both builds write beside the live archives, never into `data/generated/tiles` (AGENTS 17; memory "tiles dir holds
basemap"). The basemap's last step, `basemap_grid.requantize_archive`, writes straight to `--out`: a default `--out` IS
the live `basemap.pmtiles`. So every command names a scratch `--out` and `--no-release`:

    scripts/heavy.sh atlas-z12 30 -- .venv/bin/python -m pipeline.deliver.tiles --out data/generated/tiles-z12 --no-release
    scripts/heavy.sh basemap-z12 30 -- .venv/bin/python -m pipeline.deliver.tiles.basemap \
        --out data/generated/tiles-z12/basemap.pmtiles --no-release

Then the ids proof and pictures against the scratch pair; promotion is pmtiles + sidecar only (never the folder).

## Both archive generations draw (T1438 review, 2026-12-07)
The app no longer states the atlas's or basemap's top zoom: both sources take their archive's header (`runtime-style.ts`:
the web's `pmtiles://` TileJSON, the phone's tile server TileJSON), the corridor reads at its archive's header zoom
(`corridorLines.ts`), and the water copy and probes stop at the ladder's z13 (`water-copy.ts`). So main draws today's
z13-top archives and the z12-top ones alike; no app change rides with the promotion. `tools/overzoom.test.ts` holds it.

Owner 2026-12-07 (batch 5a, asked as a dialog): the App Store first download stays "about 500 MB" (true for the live
release: basemap 225 + atlas 213 + data 58 MB) until this rebuild. This rebuild measures the new first download and sets
`app/store-listing/listing.json` `firstDownloadMB` and `docs/ios/store/testflight-external.md` (two places) to it in
the same PR.
