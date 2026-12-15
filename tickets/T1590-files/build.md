# T1590 step 2: what was built, and the peak before and after

Built on branch `perf/T1590-update-peak`. Measured 2026-12-15 on the emulator `n1_pixel_b` (reinstall only), with the
same scenario as step 1 (`run.mjs update-peak`, map-move tag mm29193: atlas 144.5 MB and basemap 118.5 MB, both whole).
Sizes are decimal MB, total = app + user data + external.

## The design, and why

1. **Data files are kept once, by content.** Each data file is at `release/data/<sha256>`. Every set that holds those
   bytes names that one file (the pointer says `shared: true`). An update downloads the files that changed and copies
   nothing. The old code copied every unchanged file into the new release folder (+50 MB on each update).
2. **Prune works by reference.** A store file is deleted only when no held set names it. The held sets are the new set
   and the records on disk (`release/current`, `release/previous`). If a record cannot be read, the prune reports it
   and deletes no data. Prune still runs at the first launch on the new set (`boot.ts`).
3. **Sets from older apps still work.** A 0.12.0 set has no `shared`, and its files are in `release/<release>/`. The app
   opens it there, offline too. The first update copies its unchanged files into the store once, and that update's
   space check counts the copy. The older set stays whole until the new set has opened, so a rollback can still go
   back to it. Then its folder is pruned.
4. **Big downloads are moved, not doubled.** On Android the system's download folder and the app's files are on
   different file systems, so a rename fails. The claim used to copy the file, so for a moment the file was there
   twice. Now `TailMove.kt` moves the file from its end, 4 MiB at a time. It writes each chunk into a sparse file,
   syncs it, and only then cuts the chunk off the source. A move that stops part way (app killed, phone rebooted)
   continues on the next claim. The sha256 check after it still decides. iOS already moved by rename and is unchanged.
   I did not pick "read the maps from the external folder". That folder is shared storage: older Android versions let
   other apps and file managers delete files in it. The map's tile paths would also move, and reads go through FUSE.
5. **The space check counts the peak.** It counts the downloads, the one-time copy from an older set, a tiles patch
   beside the archive it rebuilds, and one chunk per claim.

## Before and after (the same scenario)

| | before (0.12.0, step 1) | after: update over a 0.12.0 set | after: update between two new sets |
|---|---|---|---|
| steady | 456.5 | 447.1 | 447.9 |
| downloads in, data being set up | 721.4 -> 769.5 | 714.1 -> 760.5 | 710.1 -> 711.0 |
| staged (old set + new set) | 769.9 | 760.5 | 711.0 |
| highest sample | 830.8 (in a claim) | 760.5 | 711.0 |
| worst worked out | ~914 (atlas copied beside itself) | 760.5 + 4.2 | 711.0 + 4.2 |
| applied, next launch | 456.5 | 447.1 | 448.0 |

- Between two new sets the update holds the old set plus the two archives (263.1) and nothing else: no 50 MB copy, and
  no second copy of an archive.
- The update over a 0.12.0 set holds 49.5 MB more: its data files copied into the store once.
- In both claims the total stayed the same from the last sample before to the first sample after (760.5 and 711.0).
  Each claim took under a second, so no sample fell inside one. The "+4.2" (one chunk) is the bound the code gives.
  It was not seen.

## The upgrade from 0.12.0 (same run)

The emulator held the 0.12.0 build (6d03173) on the live release, with its files in `release/r-cfb8e97ccdb7/`. My APK was
installed over it. The app opened that set, then took the map-move update: two archives downloaded, the 3 data files
copied into `release/data/`. After the restart: "Release, applied", and the map drew with its colours. At that launch
`release/r-cfb8e97ccdb7/` was pruned. Then back to live, with no copy. Then `test-updates.mjs reset`, and
`test/release/mm29193/` deleted from the staging bucket.

## Not verified

A real phone. iOS. The instant inside a claim (1 s samples). A kill during a claim on the phone (`TailMove` resume was
checked off the phone only: a scratch Kotlin run on fresh, resumed, cut-at-every-point, stale and empty files). An offline
launch on the phone straight after the upgrade (covered by `release-boot.test.ts`, not walked).
