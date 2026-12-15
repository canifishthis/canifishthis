# T1581 — Remove frees a satellite area's pictures at once

Status: IN REVIEW — owner: see ## Owner; left (Claude): a second Opus review (W69)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1581 | Remove / "Choose another part" frees the area's satellite pictures at once | IN REVIEW | 7dc41afe6, 8ba65e5dd, 3faa6c2f6, 0a2596ccb, 045cd965e, 94f29bcaf | second Opus review (W69); owner: the T1148 guard (below) |

Source: T1576 measurement ([measure.md](T1576-files/measure.md), finding 2): Remove drops the Mapbox tile region
(`packages/map/src/native/mapbox/corridorPacks.ts:110`, rnmapbox `deletePack` -> `tileStore.removeTileRegion`), but its
pictures stayed in `files/.mapbox/tile_store/` (152 MB) after the next launch, and went only some time later. "Choose
another part" replaces an area the same way. On the owner's phone about 70 MB has no line on any screen; this is the
likely cause.

Owner's pick, verbatim: "A: free removed areas (Recommended)".

## Work
1. Find Mapbox's documented way to evict tile packs no longer in any region (the TileStore `disk-quota` option, through
   rnmapbox's `RNMBXTileStoreModule.setOption`, or another), on Android and iOS. Never the angler's spots or photos,
   never a kept area, never the release files.
2. Remove and replace free the pictures at once; a kept area beside a removed one keeps every picture (tiles shared by
   two areas stay). A failure is shown and reported (W46), never swallowed.
3. Proof on the emulator: the test bed's `storage` scenario (T1576): `files/.mapbox/tile_store/` back near 0 after Remove,
   a second area kept whole (it still draws in airplane mode). iOS: the same on `n1_iphone_mapbox` (reinstall only).
4. W69: deletes user data, so built by Opus and reviewed by a second Opus agent, briefed with the owner's words and the diff.

## Built (2026-12-14, mine)

- Mechanism: Mapbox's `TileStore.clearAmbientCache` (its `removeTileRegion` docs: "If you need to remove the resources
  immediately @see clearAmbientCache"; tiles another region holds stay). `disk-quota` was not it: over the quota
  "request will fail", so a big save would fail. The rnmapbox patch adds `RNMBXOfflineModule.clearAmbientCache`
  (Android `TileStore.clearAmbientCache`, marked restricted in its docs; iOS the public MapboxMaps
  `TileStore.clearAmbientCache(completion:)`); `corridorPacks.free()`; the saver frees after every Remove, Stop and
  replaced part, once the region and its row are gone. A failed free is reported (`reportFailure`); no new words on screen.
- Proof, Android `storage` (n1_pixel_b, APK 8ba65e5dd): Mamquam (152.2 MB) and Stawamus (79.7 MB) saved: tile_store
  233.0 MB; Stawamus removed: 155.3 MB 5 s later, Mamquam's row unchanged; Mamquam removed: 3.0 MB at once, 3.0 MB at the
  next launch (before: 152 MB past the next launch). iOS `storage-ios` (n1_iphone_mapbox): 244.8 -> 164.8 MB, then 4.8 MB
  (empty store 4.7 MB); no airplane picture on the simulator (it cannot go offline).
- Open: `tools/imagery-cache.test.ts` (T1148, owner 2026-11-26 "Keep cache, reword the page") fails: our code now names
  the engine's ambient cache. The guard asks the owner to clear the privacy words (`IMAGERY_KEPT_*`, "may be kept on your
  device") with the change; they still read true (the cache is kept, only removed areas' pictures are cleared). Owner step.

## Owner

- [ ] 2026-12-14 — T1148 guard: Remove now clears Mapbox's ambient cache (removed areas' pictures). Keep the privacy words
  ("may be kept on your device") as they are and let the guard name this one clear, or reword them?
