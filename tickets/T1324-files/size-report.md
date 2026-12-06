# T1324 SIZE lane: measured, 2026-12-06 (MB = 10^6 bytes, exact file sizes)

Today: atlas 207.3 + basemap 226.8 = 434.1 (data/generated/tiles, read only). All builds run through scripts/heavy.sh.
All archives here are in this folder; scripts in scripts/; logs in logs/. Atlas z12 = z12 is the top pass and carries every feature (z12build.py, TOP_DETAIL 11, ~3 m).
Basemap z12 = z0-11 as today + z12 from today's z13 content on the same grid (bm12.sh). Every variant below is built by my scripts, not by the repo build.

| variant | atlas MB | basemap MB | raster MB | total | vs today 434.1 | ids missing (vs today's z13 / vs union of all zooms) | notes |
|---|---|---|---|---|---|---|---|
| today | 207.3 | 226.8 | - | 434.1 | 0 | - | z13 top |
| a lossless z12 | 147.18 | 170.23 | - | 317.42 | -116.7 | 0 / 27,363 stream | the findings' 147.2 + 170.2 reproduced to the byte |
| b = a, OSM inland lakes off, under_lake off at z12, obstacle props out | 139.38 | 142.65 | - | 282.03 | -152.1 | 0 / 27,363 | atlas -7.80 (under_lake -5.0, obstacle props -2.8), basemap -27.58 |
| c = b + forest as raster (z0-10, 256 px, 2-bit alpha PNG, one colour) | 139.38 | 77.87 | 9.07 | 226.32 | -207.8 | 0 / 27,363 | vector wood+forest off everywhere, raster replaces it; see raster table |
| c with the smallest sane raster (z0-10 256 px 1-bit PNG) | 139.38 | 77.87 | 5.18 | 222.43 | -211.7 | same | hard edges |
| c with z0-8 raster (256 px 2-bit) | 139.38 | 77.87 | 1.11 | 218.36 | -215.8 | same | from z9 the wash is 1 pixel = ~200 m at z9 and overzoomed to z18: blocky |
| d1 b, brotli q11 tiles | 134.10 | 136.00 | - | 270.10 | -164.0 | same as b | -5.28 atlas, -6.65 basemap vs b |
| d1 c, brotli | 134.10 | 73.63 | 9.07 | 216.80 | -217.3 | same | |
| d2 c + coarser fills grid2 + brotli (best stack) | 134.10 | 69.08 | 9.07 | 212.25 | -221.9 | same | grid2 = water/earth 6 m, landuse 12 m at z12 (below) |

Everything is gzip 6 unless a row says brotli. ids columns: see ids-proof.txt. Raster is not gzip (PNG/WebP are already compressed).

## a. lossless baseline
atlas 147,183,741 B; basemap 170,232,217 B. Header + directories + metadata are only ~0.10 MB of each file: nothing to win there.

## b. trims (exact, rewritten tiles, gzip 6; scripts/rewrite_pm.py)
- Atlas: under_lake dropped at z12, obstacle layer stripped of all properties: 147.18 -> 139.38 MB.
- Basemap: water polygons of kind water/lake dropped (kind_detail=river areas, ocean, lines kept): 170.23 -> 142.65 MB.
- Obstacle properties moved to release data (27,260 obstacles; layers/obstacle.geojsonl): properties keyed by obstacle_id 2.59 MB raw, 0.24 MB gzipped.
  With lon/lat (6 decimals) 3.19 MB raw, 0.52 MB gzipped.
  FINDING: obstacles have NO MVT feature id in the tiles (obstacle_id is a string, layers.py says "so no MVT id"). "Keep geometry and id" therefore keeps only geometry; after the strip a tapped obstacle cannot be matched to its data except by position, so the lon/lat figure is the honest one (or the tile must get a numeric id first).
  Also app/packages/map/style/style.json filters the obstacle layer on `type` (icons): stripping the properties needs a style change (or a per-type sub-layer). Not checked further.

## c. forest as raster (rasterized from the basemap's own landuse tiles, kinds wood + forest, colour #a0d9a0 = Protomaps light `wood`)
Vector wood+forest in the basemap is 64.4 MB (77.87 vs 142.65 MB). Raster pmtiles (MB), scripts/raster.py, files raster/r-z0-<maxz>-<px>-<fmt>.pmtiles:

| maxzoom | px | PNG 1-bit (pngbin) | PNG 2-bit alpha (pnga4) | PNG 4-bit alpha (pnga16) | WebP lossless 8-bit alpha |
|---|---|---|---|---|---|
| 8 | 256 | 0.59 | 1.11 | 1.91 | 2.52 |
| 8 | 512 | 1.54 | 2.87 | 4.53 | 4.43 |
| 10 | 256 | 5.18 | 9.07 | 14.64 | 18.34 |
| 10 | 512 | 12.64 | 21.64 | 32.93 | 31.55 |
| 12 | 256 | 38.07 | 62.12 | 96.25 | 110.32 |
| 12 | 512 | 82.76 | 135.57 | 200.66 | 182.40 |

- PNGs: Pillow palette (colour + per-entry alpha in tRNS), then oxipng level 4 (pyoxipng; the CLIs oxipng/pngquant are not installed). WebP: Pillow lossless method 4 (cwebp CLI present, unused; method 6 gave the same size, 2.9 s a tile). WebP lost to PNG-palette in every row but 512 px 4-bit; 8-bit alpha costs more than 2-4 bit.
- z12 rasters cost 38-200 MB, more than they save (vector wood is 64 MB), so a z0-12 raster only wins as 1-bit 256 px (38 MB, -26 MB) and that is 12 m/px-ish blocky edges overzoomed. The sensible range is z0-10.
- A 256 px z10 tile is ~100 m a pixel at 49 N; today's vector landuse at z10 has a 1024 grid (~37 m). So the raster is coarser than the vector at z9-10 and much coarser above (overzoomed from z10 up to z18). The z12 build's vector wood is 3 m. Preview: preview-z10.png (a z10 tile, 256 px 2-bit, enlarged 2x nearest): edges stair-step, shape reads fine at that zoom. I did NOT render it in a style next to the vector forest; "does it look acceptable" is an owner/visual call, not verified.
- Variants carry no theme: colour is baked (#a0d9a0). Dark/CVD themes need their own file (same size) or a mask + tint. MapLibre raster has no per-colour tint (only hue-rotate / brightness / saturation / contrast); Mapbox raster-color exists for raster-array sources: unverified for plain PNG. The vector layer fades in zoom 6-11 (fill-opacity 0 -> 1 times opacity.ground.cover): the raster layer needs a matching raster-opacity ramp.
- Format metadata (checked by reading the header): tile_type 2 (PNG) or 4 (WebP), tile_compression 1 (none), internal compression gzip, metadata JSON has name/type "overlay"/format "png"|"webp"/minzoom/maxzoom/tile_size/colour. Both web (pmtiles js: getTileJson gives `.png`/`.webp` tile urls; PMTiles protocol serves raster bytes) and the phone can draw it as a raster source.
- Our own tile server (app/apps/mobile/modules/tile-server): PmTilesReader.kt line 141 and the Swift twin REFUSE non-MVT archives, TileHttpServer only serves `.../{z}/{x}/{y}.mvt` as application/x-protobuf. Serving a raster archive needs: accept tile types 2/4, a `.png`/`.webp` path and tileJson url, Content-Type image/png|image/webp, no decompression for compression 1 (already supported: compression 1 = none), and skip the id watch. Not built.

## d. compression (b archives, exact; scripts/rewrite_pm.py re-encodes every unique tile from its raw MVT)
| tile compression | b atlas | b basemap | saves vs gzip 6 (both) |
|---|---|---|---|
| gzip 6 | 139.382 | 142.653 | 0 |
| gzip 9 | 139.381 | 142.644 | 0.01 (nothing) |
| zstd level 3 | 139.954 | 142.095 | -0.01 net (worse for atlas) |
| zstd level 19 | 137.299 | 140.042 | 4.69 |
| brotli q11 | 134.102 | 136.002 | 11.93 |
Brotli q11 is the winner (-3.8% atlas, -4.7% basemap); on c: basemap 77.87 -> 73.63.
Decoding before Mapbox sees the tile (the server serves tiles decompressed):
- Today's readers accept compression 0..2 only (Kotlin line 145, Swift line 175); brotli/zstd archives throw at open. Both need code.
- iOS: Compression framework has COMPRESSION_BROTLI, "available starting macOS 12.0, iOS 15.0" (read from the iPhoneOS SDK compression.h here). It has NO zstd. The Swift code's own note says gzip is handwalked around COMPRESSION_ZLIB, so brotli would be one more case. Not compiled or run.
- Android: java.util.zip has gzip/deflate only; the platform has no public brotli or zstd decoder (my knowledge, not checked against an SDK here). Needs a library: brotli (org.brotli:dec, pure Java, small) or zstd-jni (native, larger). No such dependency exists in the module (grep found none). Unverified which one is fine for the app size.
- Web: pmtiles js 4.5.0 (installed in app/) knows Compression enum Brotli/Zstd but its default decompress throws "Compression method not supported" for them; DecompressionStream is gzip-only in the code path (brotli in browsers' DecompressionStream is not something I verified). A custom `decompress` passed to `new PMTiles(url, cache, decompress)` is supported, with a wasm brotli/zstd decoder. Cost in bytes and speed not measured. Decode speed (phone) not measured for any codec.

### (2) coarser grids on basemap fills only, z12 only (z0-11 and roads/places/boundaries untouched; scripts/bm12d.sh)
Tile width at z12 is 6.38 km at 49 N, so one grid unit = 6384/2^detail m: detail 12 = 1.6 m, 11 = 3.1, 10 = 6.2, 9 = 12.5 m (a little larger further north). Worst error about half a unit; polygon edges move that much when overzoomed to z18.
| variant | water/earth detail | landuse detail | on a (gzip 6) | on b (OSM lakes off) | on c (also wood off) |
|---|---|---|---|---|---|
| today's z12 grid | 12 (1.6 m) | 11 (3.1 m) | 170.23 | 142.65 | 77.87 |
| grid1 | 11 (3.1 m) | 10 (6.2 m) | 162.25 (-7.98) | 136.50 (-6.15) | 75.63 (-2.24) |
| grid2 | 10 (6.2 m) | 9 (12.5 m) | 154.16 (-16.07) | 130.40 (-12.26) | 73.74 (-4.13) |
After c the fills are small (landuse is mostly gone), so grid2 buys 4.1 MB; c + grid2 + brotli basemap = 69.08 MB. Visual effect (3-12 m edge shifts on water and ground at z17-18) not rendered or judged.

### (3) other cheap lossless things
- Unused properties in the basemap (tile keys vs keys read by @protomaps/basemaps layers across all five flavours, plus runtime-style.ts reads `name`, `name:en`): dropping the ~50 `name:xx` translations, pgf:name:*, wikidata, ref:USCG/USPS (tier 1) saves 0.14 MB; dropping every key the style does not read (tier 2) saves 0.31 MB. Negligible; not worth the risk. (Render parity not tested.)
- Atlas properties: stream pz/sc and lake lz are not read by the style walk I did, but the style also filters on `["has","sc"]` that my walker missed, so I did not strip any atlas property other than the owner-listed obstacle ones.
- tippecanoe flags / dedupe: tile contents are already unique-stored (atlas 57,247 addressed tiles -> 43,822 contents; basemap 46,025 -> 44,131). Directory + metadata overhead 0.10 MB. gzip 9 vs 6: nothing. No other flag tried.
- Not done: z12 TOP_DETAIL 10 (6 m atlas grid, -24 MB in the findings, loses 160 stream sections and 1,109 tiny lakes) was not part of this brief and is not in any row.

## Proof (details: ids-proof.txt, ids-missing-vs-union.txt)
Only stream (1,275,672 ids), lake (387,483) and wetland (55) carry MVT ids in today's atlas.
- Against today's TOP zoom (z13): 0 missing in builds a and b for stream, lake and wetland. 
- Against the strict union over all zooms you asked for: NOT empty. 27,363 stream ids are in today's lower zooms only: 27,360 are `lake_link` route pieces (a stream line through a lake, drawn only until the zoom before its lake appears; 21,481 of them are in today's z12) and 3 are sub-grid stubs (719318, 757867, 1474649) that exist in today's z11 only. Today's own z13 lacks them too, so the z12-top builds match today's z13, but at z12 the look differs from today's z12: the lake polygon is drawn where today's z12 draws the link line. Whether that is acceptable is the owner's call.
- Basemap (a, b, c): all place names present (2,584 of 2,584); road kinds 83 of 84: minor_road/rest_area is missing, ONE feature in today's z12 tile 12/690/1384 only (today's z13 has none).
- Basemap c intentionally drops wood/forest and OSM lake polygons; those kinds are not checked as "present".

## Not verified / not done
- No render of any variant (no pixel diff, no look in the style, no device). Raster look, colour theming, opacity ramp and the Mapbox/MapLibre raster-source behaviour are untested.
- The tile server was not changed or run; brotli/zstd/raster support in it is described, not built.
- Decode speed of brotli/zstd on phone/web not measured. Archive writer is python `pmtiles` (not tippecanoe/go-pmtiles); directory layout differs slightly, effect < 0.1 MB.
- Python hash() dedup in the writer (64-bit) assumed collision-free.
- Order-1 creek trim (needs the owner's yes) not built.
- A first raster run had a bug (a wrong layer extent made tiles quarter-size); it was discarded (raster-bad-extent/ still exists, ignore) and the numbers above are from the corrected run.
