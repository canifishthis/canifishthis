# T1445 zstd readers (PR for 1.1.0): what was built and what was run (2026-12-18)

Built on the spike ([zstd-spike.md](zstd-spike.md)). READERS ONLY: no tile build step, no data, no `tile_version`, no app gate.

## What shipped in the PR
- Android: `com.github.luben:zstd-jni:1.6.0-2@aar` (module `build.gradle`), `ZstdTiles` + the byte-4 branch in `PmTilesReader.kt`.
  minSdk is 24 (React Native 0.88's `libs.versions.toml`; Expo's plugin default), so no `java.util.Base64` (API 26): a strict
  base64 decoder in `PmTiles.base64` (testable in the Mac harness; `android.util.Base64` would not be).
- iOS: zstd 1.5.7 decoder vendored (`ios/zstd/`, decode-only), `ios/Zstd.swift`, the byte-4 branch, podspec wiring.
- Web: `packages/map/src/web/zstd.ts` (decoder, per-archive decompress, `ArchiveTable`), `apps/mobile/public/tile-zstd-<hash>.wasm`
  (our own 55 KB build, reproducible: `tools/zstd-wasm/build.sh` gives the same hash), `ready.ts` swaps the protocol's archive
  table, `trace-geometry.ts` takes the same reader for the overlays' own atlas reads, `tools/web-shell.mjs` fails an export without the wasm.
- Refusals (phones at OPEN, web at the first tile): no dictionary, an id that is not the dictionary's, a dictionary the tiles
  were not made with ("Dictionary mismatch"). Phones: `archive()` throws, the app's existing failure path; web: GL's `error` event.

## Run, with results
- Parity, real archives (zstd re-encode of the live atlas and basemap, 32 KB dictionary each; sizes 122,012,017 and
  103,161,107 B as in the spike): sha256 of every decompressed tile and the per-layer id hashes, node reference on the GZIP
  archive against Swift, Kotlin (JVM) and the web decoder (node) on the zstd one. atlas: 159-line sample (64 misses) + 3,000
  random + 3,767 (every tile z<=10): 0 differing lines for all three. basemap: 3,000 random + 3,007 (every tile z<=10): 0 for all three.
  (The basemap `reference.mjs sample` list is not usable: it emits z0 tiles with negative y; left out, not fixed.)
- Fixtures + `tools/zstd-check.sh`: 14 tiles + 2 misses in 5 committed archives; parity 0 of 16 lines for web, Swift, Kotlin; the
  three broken archives are each refused by all three readers with the named cause (9 PASS lines).
- Unit tests: `tools/zstd-tiles.test.ts` (12) and `tools/web-shell.test.ts`.
- iOS: `deploy/staging/build-ios-sim.sh` (expo prebuild, pod install, xcodebuild Release simulator, committed HEAD): built in 192 s,
  no warning from the pod; the binary exports `ZSTD_createDDict`, `ZSTD_decompress_usingDDict`, `ZSTD_getDictID_fromDDict` and
  `ZstdTiles`; no duplicate symbol (no other zstd in the app on iOS). App binary 24.4 MB (not compared with a pre-zstd build).
- Android: prebuild + `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` (R8 on): built; APK 70,505,332 B; holds
  `lib/arm64-v8a/libzstd-jni-1.6.0-2.so` 494,488 B (stored, not deflated; about 226 KB over the wire in a Play split);
  `mapping.txt` keeps the zstd-jni class names, the natives and `nativePtr` (its consumer rules, review in `r8-keep-rules.pro` rule 12).
  NOT compared with an APK before this change. The APK already holds `libzstd-kmp.so` (731,872 B, via `expo`): it has no dictionary API.
- Web in Chrome (real, headless): a probe page bundling the production `zstd.ts` read three tiles of the REAL 122 MB / 103 MB zstd
  archives through pmtiles `Protocol` + `ArchiveTable` over http range requests: the wasm was fetched from the page's origin
  (application/wasm), the byte counts equal the gzip reference's (3,385 / 1,784 B), first tile 979 ms (wasm + dictionary), then 20-40 ms.
  The full app in headless Chrome drew no tiles in 40 s for the gzip control either (swiftshader), so first draw there proves nothing.
- CSP: the shipped site sets none (no `Content-Security-Policy` in `deploy/` or the site build; only the feeds worker's own
  response has one), so wasm compiles without `wasm-unsafe-eval`. If a CSP is ever added, it needs `script-src 'wasm-unsafe-eval'`.

## NOT run, and gaps for the data step (all go in T1445's open row)
- No phone or emulator run (the Mac chat: [zstd-device.md](zstd-device.md)); no iOS device build, no IPA size; no Play AAB.
- **PHONE JS READS THE ATLAS TOO, FIXED IN THIS PR (owner: "A: fix it in 1.1.0")**: `trace-geometry.ts` (route lines, info marks,
  corridors: `useAtlasOverlays`, `useCorridorGround`, `corridorLines`) used pmtiles js in Hermes, which has no wasm: a byte-4
  archive threw there. Now the phone reads DECODED tiles from its own tile server by `fetch` (`native/serverTiles.ts`: the
  TileJSON once, then each tile with `?quiet=1`, so the colouring neither hears of it nor replays it). The old byte-range
  reader (`range.native.ts`, `TileEndpoints.readRange`) is gone. Pinned by `app/tools/zstd-tiles.test.ts` (zstd = gzip tile for
  tile through the stub server, 204 = miss, error status throws), `adapter-contract.render.test.tsx` and
  `tools/replay-check.sh` (Swift: a quiet read is served and not reported). Still to see: the Mac chat's phone runs.
- No tile build step, no `tile_version` / minAppVersion bump, no release app-gate row: the data release (later).
- Third-party PMTiles viewers cannot open a dictionary archive (spike drawbacks). zstd-jni and zstd are BSD: the app has no
  third-party notice page for libraries to add them to (only fonts/icons in `app/LICENSES/`): owner's call.
