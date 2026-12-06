# T1324 findings, 2026-12-06: tile size and updates (measured)

Measured on `data/generated/tiles/` of 2026-12-04 (atlas `70ae251e968ca3b2.333de5c53cc8`, basemap `bde434178b47`) and
the three atlas releases of 2026-12-01..04 in `data/release/tiles/`. Scripts: `measure/` (a scratch venv with
`pip install pmtiles mapbox-vector-tile`; paths in them are the 2026-12-06 scratchpad's, change them; `trim2.py` reads `ord1z13.txt`, the section_ids of `layers/stream.geojsonl` with `ord` 1 and minzoom 13). MB = 10^6 bytes.

## Today
- Atlas 207.3 MB + basemap 226.8 MB = 434 MB of tiles; release data ~31 MB; ~465 MB on the phone.
- z13 alone is 256 MB (atlas 136, basemap 120). Each zoom is about twice the one below.
- Atlas by layer: stream 98, lake 30, stream_name 22, under_lake 14, parcel 8, obstacle 6, mu 6, depth_band 6, park 6.
- Basemap by layer: landuse 91 (wood ~74, glacier ~9), water 72 (OSM lake polygons ~58), roads 41, earth 16.

## Stopping at z12 (camera overzooms past it)
- Cutting z13 and overzooming today's z12 drops 1,069,367 stream sections (86%) and 265,628 lake sections: they have
  minzoom 13. The basemap loses every path, footway, service road and cycleway (z13-only in Protomaps). Not an option.
- Built properly (z12 is the top pass and carries every feature; per-feature minzoom capped at 12; `measure/z12build.py`,
  `measure/bm12.sh`):

| build | size | lost (checked by feature id against today's z13) |
|---|---|---|
| atlas z12, TOP_DETAIL 11 (same ground grid as today's z13 detail 10, ~3 m) | 147.2 MB (−60) | none |
| atlas z12, TOP_DETAIL 10 (~6 m) | 123.0 MB (−84) | 160 stream sections, 1,109 tiny lakes |
| basemap z0-11 as today + z12 from today's z13 content, same grid | 170.2 MB (−57) | none (road kinds checked) |

Not yet measured: render speed. z12 tiles get ~4x heavier (T1322).

## Trims (exact: tiles re-encoded without the features, unique contents, gzip 6; `measure/trim2.py`)

| trim | on today's tiles | on the z12 builds | cost |
|---|---|---|---|
| OSM inland lake polygons off (river areas, ocean kept) | −38.5 | −27.6 | OSM-only ponds/reservoirs, ~3% of OSM lake area |
| under_lake off at the top zoom | −5.9 | −5.0 | check against T493 |
| obstacle properties out of the tiles (into the data) | −4.5 | −2.8 | code reads them from the data |
| stream_name stops at z12 | −10.6 | (in the z12 build) | none expected |
| wood/forest off everywhere | −77.5 | −63.2 | no forest green |
| order-1 creeks that start at the top zoom off (806,760) | −31.6 | −29.0 | small creeks gone; owner rule: ask first |

OSM inland water not covered by atlas polygons (1,500 sampled z13 tiles, `measure/cover.py`): 19.6% of its area, of
which 85% is `kind_detail=river` (wide rivers as areas; the atlas draws rivers as lines), 10% untagged, 4% lake.

Stacked (rows after the first sum separately measured savings, ± a few MB): z12 builds 317 MB of tiles; + OSM lakes,
under_lake, obstacle ~282; + 6 m atlas grid ~258; + forest off ~195; + small creeks off ~170 (~200 on the phone).

## Updates
- A tile version change re-downloads the whole atlas (`app/packages/data/src/release/install.ts`); the old one is kept
  until the new opens, so ~2x atlas on the phone during an update.
- Atlas tiles changed between builds: 12-01 → 12-04am 72% (206 MB), 12-04am → pm 54% (170 MB). In 400 sampled changed
  tiles every difference was the feature ids only (`measure/churn2.py`).
- Cause: `pipeline/common/section_handles.py`: the handle is the line number in the sorted section list, so one section
  added or removed renumbers every later one.
- With ids ignored: 12-04am → pm 8 tiles, 0.1 MB; 12-01 → 12-04am 7,825 tiles, 19.0 MB.
- Basemap 10-30 → 12-03: 90% of tiles changed with ids ignored (OSM itself changed); deltas do not help there.
