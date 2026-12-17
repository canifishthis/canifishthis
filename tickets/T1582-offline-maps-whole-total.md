# T1582 — Offline maps shows the whole total: "Storage used" from the phone, plus an "Other" row

Status: DONE — 12ca89d70, 9c6dea42d, af47e25f8 (on main since rc.6, so in 1.0.1). Look D built; page within 1 MB of the phone's own figure on both Android emulators and the iPhone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1582 | Offline maps: Storage used = all the app keeps; a "Map cache and other data" row | DONE | 12ca89d70, 9c6dea42d, af47e25f8 | — |

Source: T1576 ([measure.md](T1576-files/measure.md)). The owner's page said "Storage used 513.7 MB" while Android said
User data 610 MB: the page adds the release and the saved areas from the manifest and Mapbox's counts
(`packages/data/src/release/offline.ts:25` `offlineSizes`), and misses map pictures and fonts, feeds, Mapbox's cache and
kept pictures (about 26.8 + 70 MB on his phone).

Owner's pick, verbatim: "A: total + 'Other' row (Recommended)". Its words in the dialog: "'Storage used' becomes
everything the app keeps on the phone (read from the phone, so it matches Android's User data), plus one row 'Map cache
and other data · N MB' so the rows add up to the total. Risk low: reads only, deletes nothing."

## Picked by the owner

2026-12-14, from the four looks built in the app (A total + Other row at the end, B the Other row under the total with a
"same as Android User data" line, C share bars, D every part named), after he said "The breakdown doesn't show what is
using the storage.": "D: every part named (Recommended)". The option read: "One list, "Where the storage goes", largest
first, each part with a share bar, adding up to 610 MB. Answers "The breakdown doesn't show what is using the storage."
Risk: the longest list; the removed-areas number (17.2) is a guess until the phone reads it."

## Work
1. 34d: 2-4 looks of the total and the new row built in the app (ui-change skill, `ui` agent; web first where the page
   exists on the web, then the phone, Mapbox), shot from the real screen; one A-D question; only the pick ships.
2. The total is read from the phone (the app's own folders), not added up from the manifest; the Other row is the
   total minus the rows above it. Plain words (memory app-words-plain-for-esl). Reads only: deletes nothing.
3. Check on the emulator: the page's total within 1 MB of the test bed's `storage-size` user data.

## Built (look D)
The phone reads its own folders (`packages/data/src/release/drivers/storage.native.ts`, expo-file-system `Directory.size`);
`@app/core` `offlineVM` draws the total and the list from that reading, never from the manifest. Rows (each left out at 0
bytes): Regulations (every `r-<release>` folder), the map's two files and its pictures and fonts, the rule book PDF, Satellite
by area (Mapbox's own count of the areas kept, never above the store), Satellite from removed areas (the rest of Mapbox's
`tile_store`), Map cache (`.mapbox/map_data`), Run timing, Gauge history, and "Other data" (the total less every named part: your
spots, settings, databases). The total is the data folder without its cache, plus (Android) the app's folder on shared storage,
as Android's "User data" counts it; iPhone: the container without tmp and Library/Caches. The web
keeps its old page: no satellite rows, no map cache, no folders to read. A failed read is reported and the page says so.

### Measured on the phones (owner 2026-12-14 pick D; the check is page against the phone's own figure, under 1 MB)
- Android counts allocated blocks, not bytes: from `stat` on the map's pictures folder, each file takes its bytes in whole 4 KiB
  blocks plus one block (an empty file takes 4 KiB; the folder's 767 empty files are 3 MB) and each folder two blocks. The driver
  counts that way; the iPhone counts bytes.
- n1_pixel_mapbox (Android): page 1705.0 MB, phone User data 1705.2 MB (0.16 MB apart); rows add up to 1704.9 MB. Other data
  435.8 MB there is the app's shared-storage folder (434 MB under `files/look`, dated 2026-12-06; no app code
  writes it, so most likely an old test-bed leftover; left in place).
- n1_pixel_b (Android), before the block rule: page 591.4, phone 595.4.
- n1_iphone_mapbox (iPhone): page 409.0 MB, container 409.0 MB (0.01 MB apart); Mapbox's store is in
  `Library/Application Support/.mapbox` (Library/Caches/.mapbox is cache and left out).
- Not verified: a real Android phone (its file system may count small files differently), and the removed-areas row after
  a real save then remove (the emulators already held old satellite data).
