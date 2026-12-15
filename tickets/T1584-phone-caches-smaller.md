# T1584 — The phone's caches stop growing: Mapbox's copy of our tiles, satellite leftovers, the rule-book copy

Status: IN PROGRESS — steps 1, 3, 4, 5 built (PR #951); left (Claude): the device proof (step 6, held by the rc.5 release hold), the Opus review (W69); step 2 waits on T1581

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1584 | The phone's caches stop growing: Mapbox's copy of our tiles, satellite leftovers, the rule-book copy | IN PROGRESS | 64668d48d | steps 1, 3, 4, 5 built; device proof (t1584-proof + storage, n1_pixel_b) after the release hold; Opus review (W69); step 2 waits on T1581 |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

## Work
1. Mapbox stops caching the app's own tiles: the local sources in the style the phone builds are `volatile`
   (`packages/map/src/native/style.ts`, passed at `mapbox/View.tsx:110`), and `map_data` is cleared once at the first
   launch on the new build (rnmapbox `clearData`). Today 18-21 MB of the ~57 MB cache are our own tiles from
   `127.0.0.1`, under a URL that changes each launch, never read again (`TileHttpServer.kt:196` already says `no-store`).
2. Satellite pictures left by areas removed before T1581: freed once, at the first launch after T1581 ships (T1581's
   `free()`); never a kept area, never spots or photos. Owner's phone ~10-15 MB (est); the emulator held 870 MB.
3. The rule-book copy `cache/synopsis-open.pdf` (11.7 MB, `ui-native/src/regs/synopsisPdf.native.ts:107`) deleted
   when the viewer closes, or the highlight drawn over the page instead of a copied book.
4. `files/feeds/runtiming.json` (5.84 MB) stored gzipped (1.07 MB; fflate already a dependency;
   `packages/data/src/spots/runTimingStore.native.ts:7`); time the first Run timing open before and after.
5. Android: `expo.gif.enabled` / `expo.webp.enabled` off (`gradle.properties:56,60`, 0.82 MB of the app) after a
   device check that the coho and fish WebP still decode.
6. Proof: the test bed's `storage` scenario before and after (n1_pixel_b, reinstall only), and satellite still drawing
   in airplane mode for a kept area. W46: a failed delete is shown and reported; the map cache clear, owner 2026-12-15,
   verbatim: "report only no toast but make sure the app will try again behind the scenes".

## Built (2026-12-15, PR #951, 64668d48d)
- Step 1: local sources `volatile` (`packages/map/src/native/style.ts` `phoneFinish`); `map_data` cleared once by
  `packages/map/src/native/mapbox/mapCache.ts` (from `apps/mobile/src/App.tsx`, mark `spots/map-cache-cleared.txt`).
- Step 3: `cache/synopsis-open.pdf` deleted on viewer close and at start (`synopsisPdf.native.ts` `dropMarkedCopy`).
- Step 4: `feeds/runtiming.json.gz` (`runTimingStore.native.ts`, `gzipAsync`); capture 5.84 MB → 1.09 MB (level 6, Mac).
- Step 5: `plugins/with-image-decoders.js` (GIF/WebP decoders off). WebP decode on the device NOT yet checked.
- Step 6 before (0.12.0 APK, n1_pixel_b, `storage`): map_data 7.3-8.8 MB, tile_store 222 MB, cache 2.4-3.8 MB.
  After: not run (stopped for the release hold); proof scenario `tools/testbed/scenarios/t1584-proof.mjs`.

