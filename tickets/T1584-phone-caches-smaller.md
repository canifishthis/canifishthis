# T1584 — The phone's caches stop growing: Mapbox's copy of our tiles, satellite leftovers, the rule-book copy

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1584 | The phone's caches stop growing: Mapbox's copy of our tiles, satellite leftovers, the rule-book copy | OPEN | — | lane: Opus build + Opus review (W69: it deletes files); app change, rc.6 |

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
   in airplane mode for a kept area. W46: a failed clear is shown and reported.
