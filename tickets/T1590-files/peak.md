# T1590 step 1: the app's storage peak in an update that really downloads the atlas and the basemap

Measured 2026-12-15 on the emulator `n1_pixel_b` (reinstall only), the 0.12.0 build 6d03173 (install, boot and
BgDownload code are the same at HEAD), live staging data r-cfb8e97ccdb7. Sizes are decimal MB, `du` run as root by a
loop on the phone (`lib/peak.mjs`), one sample a second, so nothing on the host slows the download.
Scenario: `run.mjs update-peak`. The update: `test-updates.mjs map-move` (server-side copies of the live atlas 144.5 MB
and basemap 118.5 MB under `test/release/mm<tag>/`, both ids moved, no patch: two whole archives, 263.0 MB).

## Steps (first update, live -> map-move)

| step | app | user data | external | total |
|---|---|---|---|---|
| steady, on the live release | 83.4 | 369.1 | 0.1 | 456.5 |
| both archives down, in the system download folder (external), data set being copied | 83.4 | 634.0 -> 682.1 | 263.1 | 721.4 -> 769.5 |
| claims: external drains into the app's folder (atlas, basemap) | 83.4 | 682.5 | 263.1 -> 0.1 | 769.9 |
| staged, waiting for the next launch (old set + new set) | 83.4 | 682.5 | 0.1 | 769.9 |
| first launch on it (applied): old set pruned | 83.4 | 369.1 | 0.1 | 456.5 |
| the launch after (nothing left to prune) | 83.4 | 369.1 | 0.1 | 456.5 |

The way back (reset to live, a second whole download) gave the same table: staged 770.0, applied 456.5.

## Peak and claim

- Highest sample: 830.8 MB (app 83.4, user data 743.4, external 263.1) in the second update's claim. The first update's
  highest was 769.9: its 1 s samples never landed inside a claim.
- Phase: the move out of the system download folder, after both archives are down and the data set is copied.
- Worked out, not seen: a claim is a copy (next point), so source and copy coexist for an instant. The atlas goes last:
  770 + 144.5 = about 914 MB total. A 118 MB copy takes under a second here, so 830.8 is a floor.
- Staged (770) lasts until the next launch; prune runs at that first launch on the new set (release folder 381 -> 68 MB
  one second after the restart), not the one after.
- Claim is a copy. `claim` tries `File.renameTo`, else copies and deletes. The download folder is
  `/sdcard/Android/data/<app>/files/bg-download`, the app's `/data/data/<app>/files`; `df` puts them on different
  mounts (`/dev/fuse` vs `/dev/block/dm-44`), so a rename fails. One sample saw the basemap in the app's folder
  (+119 MB) while the external folder still held 263.1 MB. A real phone may differ; not checked.

## Against the estimate (savings.md: steady ~343, staged ~673, up to ~818; user data)

| | estimate | measured |
|---|---|---|
| steady | 343 | 369.1 (feeds, map pictures, Mapbox caches left out of the estimate) |
| staged | 673 | 682.5 |
| peak | 818 | 743.4 seen, about 831 worked out |

The estimate holds to about 15 MB. Add the 83.4 MB app for the Storage page total: 770 staged, about 914 worst.

## The `../` url on the phone

`release/` + `../test/release/mm…/atlas.pmtiles` becomes `files/test/release/mm…/` (outside `release/`). The map opened
after apply (basemap and atlas drew). Prune removed the old set at apply, and the way back deleted the test copies.

## What is left: step 2 (build)

Share unchanged data files by name (no 50 MB copy), read the big downloads where they land or move them by rename,
count every copy in the space check, keep prune.

Not verified: a real phone (rename vs copy, other file systems); the instant of the copy (inferred, 1 s sampling); an
iPhone.
