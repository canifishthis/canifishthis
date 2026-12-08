# Batch 2 state (b012/2-small-ui)

Updated: 2026-12-07 20:43 MST
Taken by: batch 2 chat (claimed 2026-12-07 20:10 MST)

Done: T1377 (already DONE on main, #689). T1111 DONE (iPhone pull proven, 2023da018). T552 DONE (item 7 bc4af36b1;
5 and 8 were in #689). T1148 DONE (both phones read, 2023da018; sentence stays "may be kept").
T1122: table built (ff79b20a8, 2023da018), 6 rows disagree; stays OPEN (owner reads Play's form; owner picks below).

In hand: T1462 (owner 20:20: busy map-foot credit line, scale to the top with no background; owner put it in batch 2).
Next step: once batch 1 (#703) merges, merge origin/main in, then pictures web first, then phone Mapbox; owner picks.
It touches map-foot files (batch 3's folders): say so in the PR.

Owner questions owed (batch them): T1122 fixes 1-5, incl. the privacy page naming Esri while phones ask Mapbox
(seo/html.ts:241, :292), recent searches sentence, Performance Data label.
Proof owed: T1462 pictures + both engines. Then self-check, Opus review, PR.
Traps: `git push` runs a long pre-push guard (~10 min with pipeline/ changes): run it in the background, do not
chain other commands after it. Android build on n1_pixel_mapbox is not debuggable: `adb root` to read app files.
