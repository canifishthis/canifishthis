# T1581 — Remove frees a satellite area's pictures at once

Status: OPEN — owner 2026-12-14 picked it (T1576, option A "free removed areas"); for a release after 0.12.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1581 | Remove / "Choose another part" frees the area's satellite pictures at once | OPEN | — | lane (Opus build + Opus review, W69) |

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
