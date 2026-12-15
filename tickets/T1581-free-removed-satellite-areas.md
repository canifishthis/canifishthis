# T1581 — Remove frees a satellite area's pictures at once

Status: DONE — #947 merged 2026-12-15 (ab346be56); the kept area drawn offline went to T1594, Android `deletePack` to T1595

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1581 | Remove / "Choose another part" frees the area's satellite pictures at once | DONE | 7dc41afe6, e8d6aa861, db563df0c, 3d308ae92, 403d5915e; merge ab346be56 (#947) | — (offline draw: T1594; Android deletePack: T1595) |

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
  (Android `com.mapbox.common.TileStore.clearAmbientCache(callback)`, public in common 24.33.0: only the overload with
  filter options is `@RestrictTo`; on an SDK bump a change shows as a compile error or a patch that will not apply; iOS the public MapboxMaps
  `TileStore.clearAmbientCache(completion:)`); `corridorPacks.free()`; the saver frees after every Remove, Stop and
  replaced part, once the region and its row are gone. A failed free is reported (`reportFailure`); no new words on screen.
- Proof, Android `storage` (n1_pixel_b, APK 8ba65e5dd): Mamquam (152.2 MB) and Stawamus (79.7 MB) saved: tile_store
  233.0 MB; Stawamus removed: 155.3 MB 5 s later, Mamquam's row unchanged; Mamquam removed: 3.0 MB at once, 3.0 MB at the
  next launch (before: 152 MB past the next launch). iOS `storage-ios` (n1_iphone_mapbox): 244.8 -> 164.8 MB, then 4.8 MB
  (empty store 4.7 MB); no airplane picture on the simulator (it cannot go offline).
- 2026-12-15, APK f95a07a6f on n1_pixel_b (frees run one after another): Mamquam + Stawamus 235.0 MB; Stawamus removed
  157.1 MB (logged free 77.8 MB), Mamquam's row unchanged; the emulator powered off and booted again: 157.1 MB as found,
  the row listed as before; Mamquam removed 4.8 MB, 4.8 MB at the next launch. Two Removes in a row (`STORAGE_PHASE=two-out`):
  235.1 -> 4.9 MB, both frees logged (121.7 and 108.3 MB); the 12-14 run had left ~80 MB.
- Not proven: the kept area drawn in airplane mode. With the Corridors ground offline, the saved river showed only the
  water fill inside its outline, no photo (6.6 % of the map's middle changed, the check wants 15 %), in a session where no
  Remove and no free had run yet: not caused by this change; whether saved corridors draw offline at all is open.
  The runs that passed used `STORAGE_DRAW=0` (each line says the pictures were skipped).
- iOS: rnmapbox's `deletePack` answers before `removeTileRegion` has finished (it calls it without a callback), so a free
  can run before the removal ends. Nothing is lost: those pictures go at the next free. This may be the real cause of the
  12-14 ~80 MB left after two Removes in a row (that run was Android; not proven either way).
- Second Opus review (2026-12-15, MERGE AFTER FIXES, no path that drops a kept area's tiles) fixed: a free that never
  answers is reported by name after 60 s and the line goes on (`saver.ts` `freeTimeout`); the T1148 guard pins the one
  clear exactly (one call in `corridorPacks.ts`, the patch's 9 lines and 2 native calls, `packs.free(` from `saver.ts`
  alone). Android `deletePack` resolving on a failed removal: T1595.
- `tools/imagery-cache.test.ts` (T1148) named the engine's ambient cache in our code; the owner kept the words (## Owner).

## Owner

- [x] 2026-12-14 — T1148 guard: Remove now clears Mapbox's ambient cache (removed areas' pictures). Keep the privacy words
  ("may be kept on your device") as they are and let the guard name this one clear, or reword them? → 2026-12-15: "A: keep
  the words (Recommended)". The words stay; `tools/imagery-cache.test.ts` allows this one clear in the files that hold it.
