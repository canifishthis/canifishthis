# T1590 — An update stops doubling the release on the phone

Status: IN PROGRESS — lane `perf/T1590-update-peak` (../wt-t1590); IN REVIEW: W69 second review (main chat), then merge
into rc.6. Owner 2026-12-14 picked it (T1576 follow-on); not rushed. Step 2: [T1590-files/build.md](T1590-files/build.md).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1590 | An update stops doubling the release on the phone | IN PROGRESS | c7fc31dee | IN REVIEW: W69 second review (main chat), then merge into rc.6; staged 770 -> 711 MB, peak ~914 -> ~715 ([build](T1590-files/build.md)) |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

From code, not measured: a big update (atlas + basemap) peaks at ~818 MB against ~343 steady (old set + both
downloads + one copy out of the system download folder, `BgDownloadModule.kt:95-97`); a data-only update copies every
unchanged data file into the new release folder (`packages/data/src/release/install.ts:462-466`, +50 MB measured).

## Work
1. Measure the peak on the emulator with a test-channel update that changes the basemap and the atlas.
2. Data files kept once by content name, shared by releases (no copy of unchanged files); big downloads read where they
   land or moved by rename; the space check counts every copy it makes. Prune stays (`boot.ts:548`).
3. Never touch spots or photos; a failure is shown and reported (W46).

## Step 2 (built, in review)
Data files kept once at `release/data/<sha256>` and shared by every set that names them; prune by reference (the new
set and `release/current` / `release/previous`); a 0.12.0 set is opened from its folder and copied into the store once;
the Android claim moves a file from its end in 4 MiB chunks (`TailMove.kt`) in place of a copy; the space check counts
the peak. Why, and the numbers before and after: [T1590-files/build.md](T1590-files/build.md).
