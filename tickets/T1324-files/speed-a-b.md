# T1324 speed lane: today vs A vs B (Mapbox phone build, commit bcb707897 = origin/main 74ad49693 + scratch frame-time probe)

Method: each sample = app force-stopped and cold started, camera link jump to a fixed spot and zoom, first full render = camera link to the map's idle (`[camlink]` t to `[drawn]` t), then 6 swipes (350 ms) with frame intervals read. 2 runs per cell, medians over spots x runs. Variants copied over the installed atlas + basemap files (today = data/generated/tiles of the repo, same lineage as A/B; the device's own originals backed up in speed/orig and put back at the end). Raw: results.tsv, raw/.
Android = n1_pixel_mapbox emulator, frame intervals from SurfaceFlinger (native), 60 Hz, Mac host GPU. iOS = n1_iphone_mapbox simulator on the Mac GPU, frame intervals from the map's JS frame events (not native; they cannot show a frame drop the JS thread did not see). Neither is phone speed; compare variants within a row only.
jank = share of intervals over 20 ms (over 50 ms in the next column).

Spots (lon, lat): creek_valley -121.80,49.06 (Chilliwack River); vancouver -123.12,49.28; coast -125.80,49.17 (Tofino); lower_fraser -122.70,49.17 (Langley/Barnston Is.); lake_district -121.60,51.80 (Lac la Hache); province -125.00,53.50 (z8 only). Zooms 8, 11, 13, 16 (Mapbox zoom; z13 and z16 overzoom the z12 top of A/B).

| platform | zoom | variant | n | first full ms (med) | p50 ms | p95 ms | jank>20ms % | jank>50ms % 
|---|---|---|---|---|---|---|---|---
| android | z8 | today | 12 | 464.5 | 16.7 | 32.8 | 9.6 | 2.6 
| android | z8 | a | 12 | 449.5 | 16.7 | 19.6 | 4.2 | 1.1 
| android | z8 | b | 12 | 544.5 | 16.7 | 19.4 | 4.2 | 0.9 
| android | z11 | today | 10 | 719.5 | 16.7 | 23.2 | 7.6 | 1.9 
| android | z11 | a | 10 | 412.5 | 16.7 | 19.4 | 3.5 | 0.8 
| android | z11 | b | 10 | 633.5 | 16.7 | 19.9 | 4.7 | 1.6 
| android | z13 | today | 10 | 747.5 | 16.7 | 32.6 | 12.4 | 2.4 
| android | z13 | a | 10 | 655.5 | 16.7 | 18.9 | 2.2 | 0.4 
| android | z13 | b | 10 | 661.5 | 16.7 | 18.9 | 1.8 | 0.3 
| android | z16 | today | 10 | 407.5 | 16.9 | 28.5 | 13.1 | 3.0 
| android | z16 | a | 10 | 655.5 | 16.7 | 19.0 | 2.3 | 0.3 
| android | z16 | b | 10 | 652.5 | 16.7 | 19.0 | 2.3 | 0.6 
| ios | z8 | today | 12 | 644.5 | 17.0 | 18.0 | 1.8 | 0.4 
| ios | z8 | a | 12 | 606.5 | 17.0 | 17.0 | 1.6 | 0.3 
| ios | z8 | b | 12 | 610.5 | 17.0 | 18.0 | 1.7 | 0.2 
| ios | z11 | today | 10 | 645.5 | 17.0 | 18.0 | 1.9 | 0.3 
| ios | z11 | a | 10 | 637.5 | 17.0 | 17.0 | 1.9 | 0.4 
| ios | z11 | b | 10 | 642.0 | 17.0 | 18.0 | 1.8 | 0.5 
| ios | z13 | today | 10 | 663.0 | 17.0 | 18.0 | 1.9 | 0.3 
| ios | z13 | a | 10 | 626.5 | 17.0 | 17.0 | 0.4 | 0.0 
| ios | z13 | b | 10 | 631.5 | 17.0 | 17.0 | 0.8 | 0.3 
| ios | z16 | today | 10 | 641.0 | 17.0 | 17.0 | 1.9 | 0.8 
| ios | z16 | a | 10 | 633.0 | 17.0 | 17.0 | 0.1 | 0.0 
| ios | z16 | b | 10 | 632.0 | 17.0 | 17.0 | 0.5 | 0.0 

Reading: z12-top tiles (A, B) did NOT make z13/z16 slower in these runs. Android z13/z16 pan jank fell (12-13 % to about 2 %), p95 frame 29-33 ms to 19 ms; first render z13 about the same (655 vs 747 ms), z16 655 vs 407 ms (today faster there, one cell; today's z16 and z8 first-render numbers vary a lot between runs, so treat as noise-level). iOS: no difference (all about 0.63 s, 17 ms frames). B vs A: no consistent difference.
Caveats: (1) "today" ran FIRST on a freshly installed Android app (page cache, first-run state), A and B later; order effects on today's pan jank are possible, not controlled (no randomised order, no repeat of today). (2) Emulator and simulator on the Mac GPU: a phone's GPU/tile decode cost per larger tile is NOT measured; T1322's expected ~4x heavier tile decode is not visible here. (3) The "partial frames" column is meaningless on Mapbox (full only at idle) and left out. (4) 2 runs, not 3. (5) Not measured: a real phone, C/D (raster forest), memory.
