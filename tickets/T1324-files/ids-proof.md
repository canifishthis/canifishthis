IDS PROOF (T1324 size lane) 2026-12-06
Today = data/generated/tiles/atlas.pmtiles (tile_version 70ae251e968ca3b2.333de5c53cc8), read only.
Layers that carry MVT feature ids in today's tiles: lake (387,483), stream (1,275,672), wetland (55). Every other layer (obstacle, parcel, park, mu, stream_name, under_lake, ...) has no feature ids in the tiles, so there is nothing to compare for them.

A. Strict test asked for: every id in today's union over ALL zooms must be present at the build's top zoom (z12).
build                             layer     today union  today z13  build z12  missing vs union  missing vs today z13
variant-a-atlas (lossless z12)    stream      1,275,672  1,248,309  1,248,309            27,363                     0
variant-a-atlas (lossless z12)    lake          387,483    387,483    387,483                 0                     0
variant-a-atlas (lossless z12)    wetland            55         55         55                 0                     0
    stream ids missing vs union: 27,363: of which 27,360 are lake_link route pieces (layers/lake_link.geojsonl, maxzoom 5..12; drawn only up to the zoom before their lake), 3 are others.
variant-b-atlas (a + under_lake o stream      1,275,672  1,248,309  1,248,309            27,363                     0
variant-b-atlas (a + under_lake o lake          387,483    387,483    387,483                 0                     0
variant-b-atlas (a + under_lake o wetland            55         55         55                 0                     0
    stream ids missing vs union: 27,363: of which 27,360 are lake_link route pieces (layers/lake_link.geojsonl, maxzoom 5..12; drawn only up to the zoom before their lake), 3 are others.
    The 3 non-link ids: 719318, 757867, 1474649 (stream sections, ord 3/3/5; they are in today's tiles at z11 ONLY: absent from today's z8, z10, z12 and z13).
    So the strict test is NOT passed (27,363 stream ids missing from the build's z12). The ids absent are exactly the ids today's own z13 does not hold either:
    missing vs today's top zoom z13 = 0 for stream, lake and wetland in both builds. Whether a lake_link piece (a stream route through a lake that
    starts at z13 today) needs to be drawn at z12 when that lake is drawn from z12 is a design question I did not decide: with the lake polygon at z12 the link is not drawn (T493 rule), as today at z13.
    Full missing list: not written out (27,363 ids); reproduce with scripts/proof.py (ids-today.pkl minus ids-a.pkl); first 20: [719318, 757867, 1232497, 1254376, 1254381, 1254736, 1254798, 1254818, 1254821, 1254825, 1254828, 1254833, 1254972, 1255458, 1255461, 1255637, 1255755, 1256086, 1256125, 1256133]

B. Basemap builds vs today's basemap (unique tile contents, all zooms): road kinds (kind, kind_detail) and place names
  variant-a-basemap: road kinds today 84, build 83, missing [('minor_road', 'rest_area')]; place names today 2,584, build 2,584, missing 0
  variant-b-basemap: road kinds today 84, build 83, missing [('minor_road', 'rest_area')]; place names today 2,584, build 2,584, missing 0
  variant-c-basemap: road kinds today 84, build 83, missing [('minor_road', 'rest_area')]; place names today 2,584, build 2,584, missing 0
  The one missing road kind, minor_road/rest_area, is ONE feature in today's z12 tile 12/690/1384 only; today's z13 has none, so z12 builds from z13 content do not carry it.
