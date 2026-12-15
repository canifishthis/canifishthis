# T1590 — An update stops doubling the release on the phone

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1590 | An update stops doubling the release on the phone | OPEN | — | step 2 (build); step 1 measured: [T1590-files/peak.md](T1590-files/peak.md) |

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
