# Restart: the saved-spot chat (0.11.0: T1317, T1315, T1334, T1197, T1115)

Lead on Opus; lanes on disjoint files (at most 3-4), Sonnet for UI, Opus for anything that changes the stored spot,
with a read-only Opus review before such a merge. The design and the owner's picks are the tickets' `## Owner` blocks
and pictures (`T1317-shots/`, `T1315-shots/`, `T1334-shots/`, `T976-shots/`). Not in scope: T1095 (the catch log).

## State
- Step 1 merged: #479 the pick step lights the whole water (`@app/ui` `pickedWater`, reuse it on the add flow's map
  pick); in dark a picked or tapped water gets the highlight ring (owner: ring everywhere). #480 the stored shape.
- The stored spot (`app/packages/data/src/spots/model.ts`): place, water, title, `about`, `parking`, `folder`, `visits`
  (every visit, oldest first). A visit: its frozen record, notes, photos, `rating`, `clarity` (core `CLARITY`, the
  owner's angler words). Read a visit through `VisitSpot` (`visitSpot` / `withVisit` in `visits.ts`).
- Conversion (`migrate.ts` `convertSpots`): `spots.spots` is only read; `spots-v2.spots` + the marker
  `spots-v2.converted`. Unknown keys ride in `kept` / `visitKept` (keep them in `SPOT_FACTS` / `VISIT_FIELDS`).
  `put` / `patch` refuse a spot the reader would refuse: a new form must build a whole spot (`about`, `folder`, a
  non-empty `visits`).
- Folders (`spots/folders.ts`): `Folder {id, name}`, create / rename / `deleteFolderSaved` (spots first) / `moveSpot`
  / `folderOf` (an unknown id reads as "Not in a folder"); `openFolders` is a native/web pair, not yet exported from
  `index.ts` (knip): the list lane exports what it uses.
- Backup: `backupRecords.ts` RECORDS and `apps/mobile/plugins/with-backup-rules.js` (an include list) hold the new
  file, its .bak, the marker, `folders.json`, and the old file for one release (T1338 drops it).

## Left (order)
2. Two lanes: the add flow (T1315 B, three steps, Enter coordinates, the location wording) and the spot + visit pages
   (SpotScreen split, SpotHost, "Add a visit" enters the add flow at step 3).
3. Folders on the Spots list (after the add flow; both change the list header).
4. More readings for the one table (weather.ts hourly rain/wind, leadup.ts daily cloud/pressure, hourly flow inside
   the live feed's window); it changes the stored visit: Opus + review.
5. One APK, the T603 test bed, every phone check; add: install 0.10.0 on the emulator, make spots (3 visits, parking,
   photos, a backdated visit), install 0.11.0 over it, check each spot, visit and photo.
Worktrees need `.venv` linked to the main checkout's (a parity test calls it) and `pnpm -C app install`.
