# T1588 speed report: tile decode, zstd-19 + 32 KB dictionary vs deflate + preset dictionary vs today's gzip

Measured 2026-12-14 by the T1588/T1589 speed lane. Nothing shipped changed; scripts and raw numbers are scratch (method below).
Emulator and simulator run on the Mac's CPU (shared with other lanes' jobs): the numbers are RELATIVE (same run, same device,
formats interleaved per tile), never a phone's speed. Raw: 3 runs x 20 repeats per tile, median over runs.

## What was measured
- Tiles: a held-out sample of the live atlas (759 tiles, 3.8 MB raw) and basemap (726 tiles, 5.4 MB raw), stratified by zoom
  (z12 about 60 %), taken from release r-cfb8e97ccdb7's files (`data/generated/tiles`, the same bytes as on the devices).
  A DIFFERENT 2,500 tiles per archive trained the 32 KB dictionary (`zstandard` train, level 19); the deflate preset
  dictionary is the last 32 KB of that same dictionary (zlib's window), zlib level 9.
- Decode: one C program (`bench.c`: zstd 1.5.7 decoder sources, system zlib), compiled for the Android emulator (NDK 28,
  arm64, API 30) and the iOS simulator (arm64), run as a plain process on each. Today = gzip (zlib `windowBits 31`),
  deflate+dict = `inflateSetDictionary` on every tile (what a per-tile reader must do), zstd = `ZSTD_decompress_usingDDict`
  with one DDict made at open. Every decoded tile was compared byte for byte with the raw tile: 0 mismatches of 2,259 x 3.

## Per tile decode (microseconds, mean over all sample tiles; z12 only in brackets)
| device | archive | gzip (today) | deflate + dict | zstd-19 + dict |
|---|---|---|---|---|
| Android emulator | atlas | 15.7 (13.2) | 16.9 (14.5) | 5.7 (4.3) |
| Android emulator | basemap | 25.0 (12.3) | 25.9 (12.8) | 8.5 (4.3) |
| iOS simulator | atlas | 12.8 (11.8) | 25.5 (24.4) | 6.4 (5.1) |
| iOS simulator | basemap | 17.8 (10.5) | 29.8 (21.9) | 9.1 (5.2) |
| Mac host (control) | atlas | 10.2 (8.4) | 12.0 (10.2) | 6.1 (4.6) |

- zstd + dictionary decodes in 0.33-0.60 x the time of gzip on every device and archive. Deflate + dictionary is 1.04-1.2 x
  gzip on Android and about 2 x on iOS (the simulator's libz sets a dictionary slowly; per-tile setDictionary is the cost).
- Every number is a few microseconds to 30 us per tile. A full screen is about 16-40 tiles (two sources, z10-z14, 512 px
  tiles): even the worst case here, +17 us x 40 tiles, is 0.7 ms against a first draw of 450-750 ms and a 16.7 ms frame.
  Decode is not where a speed problem could come from.

## What is NOT measured (no fair device number without a reader)
- The map's first draw and a pan with the new codec: they need the tile server (`PmTilesReader.kt` / `.swift`) to read the
  new archive. Not built (the brief says stop at a prototype reader); the arithmetic above stands in, labelled as such.
- Today's Android decode is `GZIPInputStream` + `readBytes()` on the JVM (`PmTilesReader.kt:100`), slower than the C zlib timed
  here; zstd would be a native call through JNI. Today's iOS decode is Apple's `Compression` raw-deflate (`.swift:34`), not
  libz. Those two real paths were not timed; the ratios above hold for the codecs, not for those wrappers.
- Real phones (slower cores, thermal state), memory (a DDict is about 32 KB x a few, small), first-open cost.

## Size, on the same held-out tiles (extrapolated by the archive's bytes per zoom)
| | atlas 144.4 MB | basemap 118.4 MB | total saved |
|---|---|---|---|
| gzip today | 144.4 | 118.4 | |
| zstd-19 + dict | 130.3 (-14.0, -9.7 %) | 103.6 (-14.7, -12.4 %) | -28.7 MB |
| deflate + dict | 135.3 (-9.0, -6.2 %) | 108.6 (-9.7, -8.2 %) | -18.7 MB |

This matches the T1576 estimate (-28.3 / -17.6 MB) on tiles the dictionary never saw. The saving is mostly z11-z12.

## What a real reader would take (so the owner can price it)
- Android: a zstd decoder in the app (zstd-jni, or libzstd from the NDK through CMake: a new native library, about 0.1-0.3 MB
  per ABI, R8/packaging checks) and a DDict loaded from the archive's dictionary at open; the pool of 4 server threads needs
  one DCtx each. Deflate+dict needs no library (`java.util.zip.Inflater.setDictionary`).
- iOS: zstd's C sources (the 4 decoder directories, about 125 KB of code) vendored in the pod; deflate+dict needs `libz`
  (`inflateSetDictionary`), not the `Compression` framework, which has no dictionary.
- Archive: a new tile-compression byte and a place for the dictionary (PMTiles metadata or a sidecar), the pipeline's
  tile-join output re-encoded per tile, `tile_version` and the format gate bumped, both readers and the data shipped together
  (T1445's brotli plan rides the same byte: decide one codec; T1445 measured zstd without a dictionary at -4.7 MB on the
  forest stack, the dictionary is what makes it -28.7 MB here).
- Web: the pmtiles JS reader needs a decompress function for zstd (a self-hosted wasm decoder) or pako with a dictionary.
- A prototype that proves first draw and pan: the reader change above on one platform (Android) behind the archive's
  compression byte, one re-encoded atlas + basemap pair, then the same `draw-android.mjs` run as for T1589 (about a day).

## Verdict for the speed gate
Decode time passes with room to spare for zstd (faster than today) and for deflate+dict on Android. Deflate+dict on iOS is
2 x slower per tile than gzip, still about 0.02 ms a tile. First draw / pan with the codec: not measured, see above.

## Method and files
Sampling, dictionary training and encoding: `sample-tiles.py` (Python `zstandard` + `pmtiles`, seed 1588; paths inside are this
machine's scratch). Bench: `bench.c`, aggregated by `bench-analyze.py`. Compile (Android): `aarch64-linux-android30-clang -O2
-DZSTD_DISABLE_ASM=1 bench.c <zstd-1.5.7 lib/common/*.c lib/decompress/*.c> -lz`; (iOS sim): `xcrun --sdk iphonesimulator clang
-arch arm64 -target arm64-apple-ios15.0-simulator` with the same sources. Run: `bench <prefix> 20` (Android through `adb shell`
as root-less /data/local/tmp, iOS through `simctl spawn`).
