# T1505 — Saved satellite is as sharp as the online map where the engine allows (a sharper level beyond Close-up)

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1505 | saved satellite as sharp as Mapbox online: measure z16+ offline again, offer a sharper level if it exists | OPEN | — | all |

Source: owner 2026-12-09 (after saving Chehalis River at Close-up, 0.12.0 Play internal, versionCode 52), verbatim:
"Also the downloaded tiles (better quality ones) have worse quality then mapbox best quality for the Chehalis I
downloaded maybe if better quality exists it should show that too?"

Why today: Standard saves z11-13, Close-up z11-15 (`app/packages/core/src/corridors.ts`, `corridorSave.ts`
`CORRIDOR_ZOOMS`). Measured on the test phone 2026-12-05 (T1411-files/corridors-save.md): z11-13 come in z11 packs,
z14-15 in z12 packs, and "a region of z16 alone loads nothing", so the save stops at z15. Online, Mapbox Satellite
draws sharper zooms (z16 and past), which is what the owner compared against.

What to do:
1. Measure again why a z16 region loaded nothing: the tileset descriptor (`mapbox.satellite` and the style's own
   source), the region's zoom options, the SDK version (T1433), whether z16+ needs its own pack zoom. Mapbox's docs
   and terms for offline satellite zooms, quoted with URLs.
2. If sharper saving exists: a third level (e.g. "Sharpest", its zooms, its size per km and its pack cost against
   the 750 limit, T1503's "left" figure), with a picture beside Standard and Close-up as today. If it does not: the
   save page says plainly that saved photos are less sharp than online, and the map draws online tiles over the
   saved ones whenever there is signal.
3. Proof on `n1_pixel_mapbox`: the same spot of the Chehalis offline at each level beside online; the owner picks.
