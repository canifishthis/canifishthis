# T1584 — The phone's caches stop growing: Mapbox's copy of our tiles, satellite leftovers, the rule-book copy

Status: IN PROGRESS — steps 1, 3, 4, 5, 6 done (PR #951, device proof green 2026-12-15); left (Claude): step 2 in a follow-up PR (T1581 merged), its W69 review

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1584 | The phone's caches stop growing: Mapbox's copy of our tiles, satellite leftovers, the rule-book copy | IN PROGRESS | 64668d48d, 62354645b, 08874a10f, c2e0368fb | steps 1, 3-6 done (#951); step 2 (launch sweep) follow-up PR, W69 review |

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

## Device proof (2026-12-15, n1_pixel_b, testbed `t1584-proof` then `storage`, build a673b555a over the 0.12.0 APK 052509e51)
Reinstall only, never erased; the 0.12.0 APK installed and used first (a `satellite` run), so the first launch is the upgrade.
`t1584-proof` 8/8, `storage` 5/5 (run t1584-v10).
- Step 1: the first launch logs "[map cache] cleared once (T1584)", mark `T1584` written. map_data 10.9-12.5 MB as found;
  map use on this build keeps it flat (9.2 -> 9.2, 10.9 -> 10.9, 11.0 -> 11.0 MB over takes), where 0.12.0's map use grew
  it 7.3 -> 8.8 and 9.2 -> 10.9 MB. tile_store with an area kept: 149.9 -> 149.9 MB across a clear.
- Step 3: the rule book's marked copy 11,722,821 bytes while open, none once it closes.
- Step 4: runtiming 5,838,730 bytes plain -> 1,088,462 bytes gzipped, rewritten at the first read (plain read 37-117 ms);
  gz reads 225-263 ms. A plain file another build writes beside the gz is deleted at the next read (found on the shared
  test phone, fixed in c2e0368fb).
- Step 5: GIF/WebP decoders off: the coho loader at boot and the fish pictures draw, no decode failure in logcat.
- Step 6: storage totals ~600-602 MB, cache 4.0 MB steady through a save and Remove. Kept area offline (airplane mode,
  Corridors ground, z14): "Satellite saved" in the Key, the picture identical pixel for pixel before and after the clear.
  NOT shown by this proof: satellite photos inside the outline offline. Neither shot draws photos at z14, before the clear
  as after, so T1584 does not cause it; it is the T1411/T1501 offline draw, raised to the coordinator.
- Test bed: `storage` failed twice on `adb root` ("unable to connect for root: closed") right after the proof; passed on
  the third run. Not the app.

## Step 2 built (2026-12-15, follow-up PR, after T1581 #947 merged)
- `packages/ui-native/src/corridors/native/saver.ts` `start()`: once the kept areas are listed, one launch sweep frees
  the pictures no region holds (the same `packs.free()` the Removes use, in their line, 60 s timeout). Once per phone:
  mark `files/spots/satellite-swept.txt` (`@app/data` `openSatelliteSweepStore`), written only after the free answered;
  a failed or silent free, or a mark that cannot be read or written, is reported (W46) and the next launch sweeps again.
  The ticket's "once, at the first launch after T1581 ships", not every launch: the T1148 "Keep cache" choice stands.
- Guard `tools/imagery-cache.test.ts` names the sweep in its header; `packs.free(` is still called once, from the saver.
- Tests: `saver.test.ts` (sweep once at start with kept rows listed and none removed; marked, never again; failure and
  timeout leave no mark; unreadable / unwritable mark reported; a Remove right after start frees after it, one at a
  time). Six mutants killed.
- Device check (n1_pixel_b, build bbea404e3 over 0.12.0, `t1584-proof` 8/8 then `storage` 8/8 with `STORAGE_DRAW=0`):
  no area kept, the first launch's sweep freed tile_store 149.9 -> 4.6 MB (run t1584-s1); two areas kept (Mamquam and
  Stawamus), it logged `"freed":0` and tile_store stayed 224.2 -> 224.2 MB (t1584-s2). After it, a kept area went through
  the map cache clear and the sweep again: tile_store 149.9 -> 149.9 MB, "Satellite saved" in the Key offline. Removes
  still free at once (Stawamus 77.8 MB, Mamquam 152.2 MB) and the store ends at 4.9 MB.
- Not proven: the saved photos drawn offline. The Corridors ground offline shows the outline and the water fill, no
  photo, before any clear or sweep as after (pixel for pixel), as T1581 found on builds without T1584 (6.6 %, its
  "whether saved corridors draw offline at all is open"). The `storage` airplane check fails the same way here, so it ran
  with `STORAGE_DRAW=0`, as T1581's passing runs did.

