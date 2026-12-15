# T1590 — An update stops doubling the release on the phone

Status: DONE — #983 (63c458a3a) + #984 (5a7f83f16) merged 2026-12-15 after the W69 second review; device checks are the rc.6 pass
into rc.6. Owner 2026-12-14 picked it (T1576 follow-on); not rushed. Step 2: [T1590-files/build.md](T1590-files/build.md).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1590 | An update stops doubling the release on the phone | DONE | 5df15ce0b, c7fc31dee, ecaf585a0, 46f8f2fe6; merges 63c458a3a (#983), 5a7f83f16 (#984) | — (rc.6 device pass, release chat: a real phone, iOS, a kill mid-claim) |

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
