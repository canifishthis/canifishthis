# T1445 — Brotli-compressed tiles, decoded by our tile server before the map sees them

Status: PARTIAL — brotli phone decoders merged (#1060, e301986c8); zstd + dictionary readers on all three platforms in the 1.1.0 PR (data step left); codec picked (owner 2026-12-16: brotli, 12-18: zstd); left (Claude): build step, `tile_version` and the 1.1.0 gate are built in the stacked data PR (items 9-12); still to do: a real build, the staging old-app run, a phone run of first draw. Into 1.0.1; ticket sweep 2026-12-17 (owner: "All as proposed")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1445 | Brotli-compressed tiles, decoded by our tile server before the map sees them | PARTIAL | e301986c8 | left: zstd readers PR (Mac chat: both-phone run, [zstd-device.md](T1445-files/zstd-device.md)); then phone JS atlas reads (Hermes has no wasm), build step, data + tile_version + minAppVersion 1.1.0; plus T1588, T699 (merged, T1599) |

Release: this release
Affects: data, mobile app

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
Brotli q11 instead of gzip: 226.3 -> 216.8 MB on the forest-raster stack; with T1444, 212.25 MB. zstd saves only
4.7 MB and iOS has no decoder for it: skip zstd.

## Plan
1. Build: tile-join/pmtiles with brotli for the atlas and basemap (the raster stays PNG).
2. Phone tile server decodes before Mapbox: iOS has brotli built in (Compression framework, iOS 15+); Android needs a
   decoder library (well-established, e.g. `org.brotli:dec`). Today the server refuses compression other than 0-2.
3. Web: pmtiles js 4.5.0 throws on brotli unless given a decompress function: a self-hosted decoder (no CDN).
4. Measure decode time per tile on a phone-class device; abandon if it slows panning.

## Acceptance
All three platforms draw brotli archives; decode cost measured; MB measured. Size: M. Depends: T1438, T1443.

## Moved to 0.12.1 (2026-12-08)

It depends on T1443, which the owner moved to 0.12.1 the same day to finish batch 4 sooner. Without the forest picture the saving is about 10 MB of 263 MB, for a new decoder on three platforms (one a new Android library). It ships with T1443.

## Merged in 2026-12-15 (T1599): T1588 — Map tiles compressed better (zstd or deflate with a trained dictionary)
From tickets/T1588-tile-compression-dictionary.md (full text in the archive after the next archive pass).
1. Map tiles compressed better (owner 2026-12-14: savings "C: B + big changes"; "Drop basemap's copy (Recommended)" of the province streams and lakes; "All data changes in rc6 but it isn't a rush"). Measures: [T1576-files/savings.md](T1576-files/savings.md); speed report: [T1445-files/speed.md](T1445-files/speed.md) (moved from T1588-files).
2. Speed tests first on both phones (tile decode time, first draw, a pan, before and after). Sample estimates: zstd 19 + 32 KB dictionary atlas -12.5 MB, basemap -15.8 MB (Android needs a library, iOS vendored C); deflate + preset dictionary -7.8 / -9.8 MB (zlib `setDictionary`, the web needs pako). Decode was faster (zstd) or equal; draw not measured without a reader.
3. The tile server is ours (`app/apps/mobile/modules/tile-server/*/PmTilesReader.*`), so the codec is free, but the tile compression byte changes: the app and data ship together. Owner decides the codec, then a lane. Read it with the brotli plan above (zstd has no iOS decoder).

## Merged in 2026-12-15 (T1599): T699 — Trim the map tiles and basemap
From tickets/T699-trim-tiles-and-basemap.md (full text in the archive after the next archive pass).
1. Due: measure the tile and basemap sizes now that depth draws from z8 (S). Any trim or rebuild waits for stocked lakes (T200) and the engine pick (T1155) (owner 2026-12-04: "Split: due piece in (Recommended)").
2. Scope when picked up: zoom ranges, attribute columns per layer and simplification per zoom for the tiles and the basemap (about 412 MB at the 2026-11-12 survey); measure each saving on the live release first, against what the map loses. No shipped change and no tile rebuild until the owner un-defers it; tiles and bundle share a vintage.
3. T891 part two folds in (owner "Fold into T699 later"): braids simplified harder at low and middle zoom in the tile build, keeping rule-bearing pieces tappable at high zoom; pictures first (Lillooet at Tipella, lower Fraser, Squamish, Skeena).
4. From T461: the tidal-water polygon simpler and quieter. The quieter look is built (f3038a255). Left: measure vertices and bytes of `tidal_water` per tile at z9-z14 and its frame-time share over the Fraser estuary and Howe Sound; simplify at the tile build (per-zoom tolerance, drop slivers, merge stream footprints); the tap answer must not move. Rides a tile rebuild that ships with a release.

## Progress 2026-12-16 (batch B6, lane b6-size): the two phone decoders, measured
- Built: PMTiles compression 3 (brotli) in `PmTilesReader.swift` (Apple `Compression`, built in) and `PmTilesReader.kt`
  (`org.brotli:dec:0.1.2`, pure Java, 96 KB, added to the module's `build.gradle`). The server still refuses 4 (zstd).
- Real size, every tile of the live atlas + basemap re-encoded at brotli q11 beside them (`tools/brotli-reencode.py`; the
  live files untouched): atlas 136.19 -> 130.62 MB (-5.58), basemap 118.46 -> 110.67 MB (-7.79): **-13.4 MB of 254.7 (5.3 %)**.
  A zstd + 32 KB dictionary measured -28.7 MB (speed.md): brotli is less than half of that.
- Proof: 448 tiles (253 atlas, 195 basemap, across zooms) read from the brotli archives by the Swift and Kotlin harnesses are
  byte-identical (sha256 per tile + feature ids) to the node reference on the original gzip archives.
- Decode per tile on the Mac (harness `bench`, us, 40 passes, read + decompress): atlas Swift 18.7 gzip / 22.0 brotli, Kotlin
  (JVM) 23.4 / 54.8; basemap Swift 21.8 / 28.2, Kotlin 29.2 / 74.3. At most +45 us a tile, +1.8 ms for a 40-tile screen, against a
  450-750 ms first draw. A real phone's number is not measured (no emulator tonight).
- NOT done (next step, in this order): (1) the owner picks the codec: brotli (-13.4 MB, no native library, web needs a
  decoder) or zstd + dictionary (-28.7 MB, native library on both phones, speed.md); the compression byte is one choice for
  all three platforms. (2) Web: `pmtiles` js throws on brotli; `ready.ts` builds `new Protocol()`, so it needs a PMTiles with a
  `decompress` that sends byte 3 to a self-hosted decoder (no CDN). (3) The build step: re-encode in the tile build
  (`brotli-reencode.py` is the working core), bump `tile_version` and the format gate; tiles + app ship together. (4) A phone
  run of first draw and a pan. Run the parity check: `tools/build-harnesses.sh <out>`, then `reference.mjs ids` on the gzip
  archive against `harness-swift|harness-kotlin ids` on the brotli one.

## Owner's codec answer (2026-12-16)
Owner, verbatim: "Is zstd slower? Brotli for now maybe zstd in future if no draw backs"

c1 note: zstd decodes faster than brotli; its drawback is a native zstd library on both phones plus a web decoder. Kept as a later ticket.

## Owner's zstd answers (verbatim, 2026-12-18)
"we want all platforms to read it we could release data later. but also maybe go straight to the more compression one then ?" then he picked "Test zstd first (Recommended)". The spike passed on all three at the desk, so the zstd readers go in 1.1.0; the data comes later.

## Owner's answer on the phone JS reads (2026-12-18, verbatim)
"A: fix it in 1.1.0 (Recommended)". The option read: "One more lane: the phone's JS reads tiles through our tile server (which already decodes zstd) instead of pmtiles js. Then one device run on both phones covers map + overlays, review, arm. 1.1.0 truly reads zstd everywhere; the data switch later is gated to 1.1.0+." So item 5 below is built in this PR (lane: phone JS tile reads through the tile server).

## zstd readers (PR, 1.1.0): built 2026-12-18
Details, numbers and gaps: [zstd-readers.md](T1445-files/zstd-readers.md); the spike: [zstd-spike.md](T1445-files/zstd-spike.md).
1. Readers for PMTiles compression 4 (zstd + the archive's dictionary in its metadata) on Android (zstd-jni), iOS (vendored zstd 1.5.7) and web (our 55 KB wasm). Brotli and gzip readers unchanged. minSdk 24, so a hand-made base64 decoder.
2. A zstd archive with no dictionary, a wrong id or the wrong dictionary is REFUSED by name (phones at open, web at the first tile). Pinned by `tools/zstd-check.sh` (5 fixtures, Swift + Kotlin + web: 0 differing lines, 9 refusals) and `app/tools/zstd-tiles.test.ts``.
3. Real archives: 0 differing lines on 6,000+ tiles of atlas and basemap for all three readers. iOS simulator build and Android release APK (R8 on) built; web decoded real tiles in Chrome.
4. Mac chat, 2026-12-18/19: both phones ran on the scratch zstd release: the map draws on first open and `pan` passes on Android and iPhone; tile server errors 0; no zstd or dictionary line; the gzip pan comparison was NOT measured (emulator stuck on mobile data). Results: [zstd-device.md](T1445-files/zstd-device.md) "Results".
5. Phone JS reads (route lines, info marks, corridors) now go through the phone's tile server (decoded tiles by loopback `fetch`, `?quiet=1`), so byte-4 archives read there too; byte-range reader removed. Needs the Mac chat's phone run (pass line 5 in zstd-device.md).
6. Still not built (items 9-11 build the first three): library notice (BSD) page. [Was: tile build step, `tile_version`, release minAppVersion 1.1.0.]
7. Owner 2026-12-19, asked whether the zstd data could ship in 1.1.0 itself (release stamped minAppVersion 1.1.0): he
   picked "Tell me install counts first", then wrote: "we can keep it i am just curious why that method is bad". So the
   split stays: 1.1.0 ships the readers with gzip data; the data switch is a later release.
8. Owner 2026-12-19, after the "frozen" explanation (an older app keeps its release and says "Update the app to get new
   regulations" until it updates): "that sounds fine. lets release new data right away then". So the zstd DATA ships in
   1.1.0 with the readers: tile build step, `tile_version`, release minAppVersion 1.1.0, old-app gate run, device runs on
   the real candidate (item 6's list, now this release).
9. Built 2026-12-19 (PR stacked on #1106, W69 review wanted: gate logic): the tile build writes zstd. One encoder `pipeline/deliver/tiles/zstd_encode.py` (the spike script is gone), deterministic; atlas and basemap releases are zstd archives with the dictionary in their metadata; a tile-format guard refuses a missing dictionary, wrong id, "Dictionary mismatch" or another codec. Details: [zstd-data.md](T1445-files/zstd-data.md).
10. `tile_version` / basemap id are the hash of the ZSTD bytes (the encoding is in the version; same 16 + 12 hex shape, no app change). Manifest `tiles.current` and `basemap` carry `codec: "zstd"` (gzip: no key, old release ids unchanged).
11. The gate: a zstd release needs the oldest RECORDED app that reads zstd (`app_reads.json` row `tile_codecs`, written by the cut: `release --cut 1.1.0 --reads-moved "T1445: zstd tile readers"`); until that row exists a zstd release is refused at any stamp; lower or unstamped, and an unknown codec, are refused by name. Only a release naming zstd tiles is held to it. An older app keeps its release and shows "Update the app to get new regulations" (existing app code and tests, unchanged).
12. Review fixes (2026-12-19): the zstd copy is cut from NORMALISED metadata (no checkout path in the version); the dictionary of the release before is reused (`--retrain-dictionary` trains a new one) so T1447 patches stay alive; staging upload refuses an empty MIN_APP_VERSION; compression uses bounded threads.
13. NOT run: no real atlas/basemap build or encode of live data, no release, no upload, no old-app run on staging, no device run. Left (Claude/Mac chat): one real build + `--check` of the result, the staging gate run with a real old app, phone and web runs on the candidate, the BSD notice page.
14. Owner 2026-12-19, when the zstd data may reach PRODUCTION (production is his, A7; nothing built for it). Question: phones ship no map data, so once zstd data is in production a fresh install of 1.0.0 (still in the stores until 1.1.0 is approved and rolled out) gets no map at all. He picked: "After 1.1.0 is in stores (Recommended)". The option read: "1.1.0 (readers + zstd data) is built and tested as planned; you push the zstd data to production only once 1.1.0 is live for new installs on both Play and the App Store. Until then production stays on today's gzip data. No new user ever opens a blank map." Owner step: push the zstd data to production only after 1.1.0 is live for new installs on both stores.
