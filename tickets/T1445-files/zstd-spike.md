# T1445 zstd spike: can all three platforms read zstd + a trained dictionary?

Measured 2026-12-18 on the Mac (branch `spike/T1445-zstd`, no PR). Nothing shipped changed: the live tiles dir, the data
releases and production are untouched; the re-encoded archives are scratch files beside them. Owner's question
(2026-12-16: "Is zstd slower? Brotli for now maybe zstd in future if no draw backs"; 2026-12-18: "we want all platforms to read
it we could release data later"; picked "Test zstd first (Recommended)": readers for all three platforms go into 1.1.0 as zstd
if all three can read it, else as Brotli).

## Verdict

| platform | verdict | decoder | adds |
|---|---|---|---|
| Android tile server | **GO** | `com.github.luben:zstd-jni` 1.6.0-2 (BSD-2), native, `ZstdDictDecompress` | arm64-v8a 0.23 MB in the APK (0.49 MB raw .so) |
| iOS tile server | **GO** | zstd 1.5.7's own C decoder, vendored, decompress-only | about 0.14 MB in the app binary (0.06 MB in the IPA) |
| Web map | **GO** | our own decode-only wasm build of the same C (`tile_zstd.wasm`); `pmtiles` js takes it through `decompress` | 19.3 KB gzipped (55.7 KB raw) |

All three decode a trained-dictionary archive byte for byte like today's gzip. zstd is also the FASTEST of the three codecs
(below), not slower. The one real cost is work, not risk: a native library on Android, vendored C on iOS, a 55 KB wasm and a
small wrapper on the web, and a dictionary plan (item 4). Because all three can read it, the owner's rule means the zstd
readers go in 1.1.0; the data switches in a later release.

## 1. Android: zstd-jni
- No pure-Java decoder takes a dictionary: airlift `aircompressor-v3` 3.17 (Apache-2.0) has no dictionary API in its Java decoder, and Square's `zstd-kmp` 0.4.0 has only `ZstdDecompressor`, no dictionary. So: native.
- `com.github.luben:zstd-jni:1.6.0-2` (latest on Maven Central 2026-12; BSD 2-Clause; minSdk 21; ships its own
  `proguard.txt` consumer rules, so R8 keeps the JNI names). API used: `ZstdDictDecompress(bytes)` once per archive, one
  `ZstdDecompressCtx().loadDict(dict)` per thread (the server pool is 4), `getFrameContentSize` + `decompress(src, size)`.
- Size per ABI of the .so (from the .aar): arm64-v8a 494,488 B (226,769 B deflated in the APK), armeabi-v7a 376,812
  (200,841), x86 571,416 (243,695), x86_64 564,264 (235,206). Plus `classes.jar` 68 KB before R8. A universal APK carries all
  four (about 0.9 MB deflated); a Play split delivers one. It is a FULL codec (compressor too): a decode-only libzstd built by
  hand with the NDK is 213,504 B raw / 74,962 B deflated on arm64 (measured), but is our own JNI code: not recommended for a
  saving of 150 KB.
- `java.util.Base64` (used in the spike reader for the dictionary) needs API 26: check the app's minSdk, or decode with
  `android.util.Base64` (that line is not harness-testable) or a 12-line decoder.

## 2. iOS: vendored zstd decoder
- `ios/zstd/` holds zstd 1.5.7 `lib/common` (minus `pool`, `threading`) + `lib/decompress` + `zstd.h`, `zstd_errors.h`,
  LICENSE (BSD-3-Clause or GPLv2, our pick BSD): 31 files, 976 KB of source, decompress-only, no compressor, no threads.
  Compile flags `-DZSTD_DISABLE_ASM=1 -DDYNAMIC_BMI2=0` (the amd64 .S file is left out; arm64 has none).
- Size measured (arm64, iphoneos SDK, `-Os`, dead-strip): `__TEXT` 32 KB -> 180 KB for a test binary that calls
  `ZSTD_decompress_usingDDict`: +147 KB (16 KB page steps); the gzip of that binary grows 57 KB, so about +0.06 MB in the IPA.
- Swift side: `ios/Zstd.swift` (`ZstdTiles`: one `ZSTD_DDict` per archive, a lock-guarded pool of `ZSTD_DCtx`, at most 4).
  `ZSTD_decompress_usingDDict` refuses a frame made with another dictionary ("Dictionary mismatch").
- Build wiring: the Mac harness compiles the C to objects and gives swiftc `-import-objc-header ios/zstd/TileServerZstd.h`.
  For the Expo pod (NOT built here: no Xcode project run): in `TileServer.podspec` add `"zstd/**/*.{h,c}"` to `source_files`,
  `public_header_files = ['zstd/TileServerZstd.h','zstd/zstd.h','zstd/zstd_errors.h']`, `GCC_PREPROCESSOR_DEFINITIONS =
  'ZSTD_DISABLE_ASM=1 DYNAMIC_BMI2=0'`, `HEADER_SEARCH_PATHS = '$(PODS_TARGET_SRCROOT)/zstd'`. A static-framework pod with
  `DEFINES_MODULE` exposes its public C headers to its own Swift files. Needs one `pod install` + simulator build to confirm.

## 3. Web: our own wasm (a maintained one exists, but is 4 x larger and 1.8 x slower)
| decoder | wasm raw | gzipped | dictionary call | note |
|---|---|---|---|---|
| `@bokuweb/zstd-wasm` 0.0.28 (MIT, active, Dec 2026) | 250,531 B | 78,997 B (+ about 12 KB JS glue) | `decompressUsingDict` (`ZSTD_decompress_usingDict`) | full codec; re-reads the dictionary every tile |
| `tools/zstd-wasm/tile_zstd.wasm` (ours, zstd 1.5.7 decoder) | 55,657 B | 19,289 B (15,314 B brotli) | `ZSTD_decompress_usingDDict` | decode-only, static contexts, no malloc; JS wrapper `tile-zstd.mjs` about 1 KB |
- Others: `fzstd` (pure JS, MIT, last release 2024-03) and `zstddec` (wasm, MIT) take no dictionary; `zstd-codec` has
  dictionaries but is unmaintained (2024). So a maintained general package that supports a dictionary exists (bokuweb) but only
  at 4 x the bytes; the small one is a 50-line C file plus the vendored decoder, rebuilt by `tools/zstd-wasm/build.sh` (needs a
  wasm32 clang: the Android NDK's works). Uses wasm bulk-memory (Chrome 75, Firefox 79, Safari 15).
- `pmtiles` js 4.5.0: `new PMTiles(source, cache, decompress)` calls `decompress(buf, compression)` for byte 4 once it is
  given one; `tools/zstd-web.mjs` is that function (lazily reads the dictionary from `getMetadata()`, gzip for the rest).
  BUT `Protocol` builds its own `PMTiles` with the default decompress, so `ready.ts` (`new Protocol().tile`) must call
  `protocol.add(new PMTiles(url, undefined, decompress))` for each archive address first (a 15-line wrapper), then use it.
- Self-hosted: the .wasm is a file of our own origin (the site bundle or R2 beside the data); no CDN.

## 4. Where the dictionary lives
Proposal: **inside each archive, in the PMTiles JSON metadata**: `zstd_dictionary` (base64 of the 32 KB dictionary) and
`zstd_dictionary_id`. Directories and metadata stay gzip, so every PMTiles tool still reads them. Why: the dictionary travels
with the tiles it made (no way for the two to drift or a sidecar to be missing); all three readers already read the metadata;
zstd frames carry the dictionary id, so a wrong dictionary is refused by the decoder, not decoded to garbage.
- Rebuilt with a new dictionary: the new archive carries its own; no app change. (Rebuilds already change the tile version.)
- Old app: both phone readers and `pmtiles` js throw on an archive with compression byte 4 at open (proved with the pre-spike readers:
  Swift and Kotlin print "tile compression 4 is not supported"; the web throws "Compression method not supported"), so a zstd
  archive never draws wrongly: it fails loudly. To keep an old app from DOWNLOADING one, the data release must be stamped
  with a minimum app version of the first zstd reader (1.1.0), through the release app gate (`pipeline/deliver/release/
  app_gate.py`, `app_reads.json`). That wiring is not done or checked here.
- Cost: 32 KB per archive (about 0.04 MB in the metadata); the web fetches it once per archive (one range request,
  about 34 KB gzipped, since a dictionary does not compress).
- Dictionary size (held-out tiles, vs gzip): atlas 16 KB -10.3 %, 32 KB -10.9 %, 64 KB -11.3 %, 128 KB -11.7 %; basemap -12.9 /
  -13.4 / -13.7 / -14.0 %. Without a dictionary zstd-19 is only -1.7 % / -2.6 %: the dictionary is the whole gain. 32 KB is the
  knee; 128 KB buys about 0.8 points more for 4 x the per-archive overhead.

## 5. Parity and speed (this Mac, Apple silicon, other lanes running, load 6-8)
Re-encoded with `tools/zstd-reencode.py` (zstd level 19, a 32 KB dictionary trained on 4,000 random tiles of the archive, one
per archive) and `brotli-reencode.py` (q11), into the scratchpad beside the live files.
- **Parity**: sha256 of every decompressed tile and the per-layer feature-id hashes, printed by the node reference
  (`reference.mjs ids` on the live GZIP archive) against Swift, Kotlin (JVM, zstd-jni's Mac library) and the web decoder
  (node, our wasm) on the ZSTD archive: atlas 159 + 3,000 random + 3,767 (every tile z<=10), basemap 195 + 3,000 random +
  3,007 (every tile z<=10): **0 differing lines in all of them, for all three readers**. The bokuweb wasm matches on the first
  two lists. Failure paths: an archive whose tiles were made with a different dictionary, and one with no dictionary in its
  metadata, are refused by all three with a message naming the cause ("Dictionary mismatch" / "no zstd_dictionary").
  Not covered: the Kotlin run is on a desktop JVM, not Android's runtime; the .so is the same C code but was not run.
- **Decode per tile** (read + decompress, microseconds, 3,000 random tiles x 15 passes, best of 2 runs; z12 dominates):
  | | gzip (today) | brotli | zstd + dict |
  |---|---|---|---|
  | Swift atlas / basemap | 13.7 / 15.6 | 17.2 / 20.9 | **4.6 / 4.9** |
  | Kotlin JVM atlas / basemap | 17.6 / 20.8 | 36.6 / 40.6 | **5.6 / 5.6** |
  | Web (node), ours, atlas / basemap | 8.8 / 10.5 | 16.8 / 21.6 | **5.6 / 6.5** (bokuweb 9.8 / 11.2) |
  Swift gzip is Apple `Compression`, Swift brotli the same framework, Kotlin gzip `GZIPInputStream` and brotli `org.brotli:dec`
  (pure Java), web gzip/brotli node's zlib. zstd is 1.6-3.7 x faster than gzip and 3-7 x faster than brotli. First draw and a pan on
  a phone are NOT measured (no emulator); earlier arithmetic (speed.md): decode is under 1 ms of a 450-750 ms first draw.
- **Real size**, whole archives (bytes): atlas gzip 136,192,625 -> brotli 130,616,209 (-5.58 MB) -> **zstd 122,012,017 (-14.18
  MB, -10.4 %)**; basemap 118,462,773 -> 110,670,019 (-7.79 MB) -> **103,161,107 (-15.30 MB, -12.9 %)**. Total **-29.5 MB of
  254.7 (-11.6 %) against brotli's -13.4 MB** (T1445 plan, speed.md estimated -28.7). The 4,000 training tiles are inside the
  archive; the held-out ratio (-10.9 % / -13.4 %) shows the saving is not flattered by that. The re-encode of both archives
  took under a minute on this Mac.

## 6. Work left to ship the readers in 1.1.0 (size M, three lanes)
1. Android: `implementation 'com.github.luben:zstd-jni:1.6.0-2@aar'` in the module's `build.gradle`, the spike's `ZstdTiles` and
   byte-4 branch in `PmTilesReader.kt` (done here, harness-proven), a Base64 check for the minSdk, an emulator run (open an
   archive, first draw, a pan, release APK size per ABI, R8 on).
2. iOS: the podspec wiring above, then a simulator build and run; the Swift side is done and harness-proven.
3. Web: commit `tile_zstd.wasm` (or serve it from R2), add `ready.ts`'s per-archive `protocol.add` wrapper with
   `tile-zstd.mjs`, a bundler rule for the .wasm, a browser run (first draw), CSP check for wasm (`wasm-unsafe-eval`).
4. The build step: zstd re-encode in the tile build (`zstd-reencode.py` is the working core: `zstandard` is a new pipeline
   dependency), `tile_version` + the release's minimum app version bump, a tile-format guard that reads byte 4 and the dictionary.
5. Data: the later release; apps older than 1.1.0 must not be offered it.

## Drawbacks the owner should hear
- Third-party PMTiles viewers (pmtiles.io, QGIS, a plain `pmtiles` js) cannot open a dictionary-compressed archive: they need the
  dictionary. Our own tools do (the harness, `reference.mjs` with `ZSTD_WEB=1`).
- A native library on Android (0.23 MB per ABI, a new thing for R8/packaging checks) and vendored C on iOS to keep patched.
- The web needs a wasm decoder (19 KB gz) plus one 34 KB fetch per archive; bulk-memory wasm (Safari 15+).
- Dictionary quality depends on the training sample; a rebuild with changed content should retrain (the script does).
- Not measured: phone first draw / pan, real phone decode speed, APK/IPA size from a real build, the pod build, the browser.

## Files (branch `spike/T1445-zstd`, under `app/apps/mobile/modules/tile-server/`)
`tools/zstd-reencode.py`, `ios/Zstd.swift`, `ios/zstd/` (vendored), `android/.../PmTilesReader.kt` (byte 4 + `ZstdTiles`),
`ios/PmTilesReader.swift`, `tools/build-harnesses.sh` (needs `ZSTDJAR=<zstd-jni-1.6.0-2.jar>`), `tools/zstd-web.mjs`,
`tools/zstd-web-bench.mjs`, `tools/reference.mjs` (`ZSTD_WEB=1`), `tools/zstd-wasm/` (`tile_zstd.c`, `shim/`, `build.sh`, the
built `tile_zstd.wasm`, `tile-zstd.mjs`). Run: `ZSTDJAR=... tools/build-harnesses.sh <out>`, then `reference.mjs ids <gzip>
<list>` against `harness-swift|harness-kotlin ids <zstd> <list>` and `ZSTD_WEB=1 reference.mjs ids <zstd> <list>`.
