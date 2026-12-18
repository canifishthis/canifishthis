# T1594 — A saved satellite area draws its pictures with the phone offline

Status: IN PROGRESS — fix drafted (unarmed; online bounds check and device proof owed); cause and fix below; iOS not proved

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1594 | Saved satellite area shows no pictures in airplane mode | IN PROGRESS | — | fix: keep the source's `url` (drop `boundedTiles`), bounded by `bounds`; Android proved; iOS not tried |

Source: T1581 (PR #947), its `storage` scenario on n1_pixel_b (APK f95a07a6f, 2026-12-15). Lane's words (mine marked):
"On the Corridors ground offline, the saved Mamquam shows only the water fill inside its outline, with no photo. Run 7
failed on this check. No Remove or free had run in that session yet, so T1581 did not cause it."

The owner's standing rule is that the app stays fully offline (memory app-port-direction). Saving an area is for exactly
this case, so this is a broken promise to the angler, not a look.

## Work
1. Repro on Android (n1_pixel_b, lock 4, `TESTBED_MAPBOX_AVD=n1_pixel_b`) and iOS (n1_iphone_mapbox): save an area,
   airplane mode, cold start, open the area on the satellite ground. The test bed has the steps: the `storage`
   scenario's draw check (`STORAGE_DRAW=1`, the default; the T1581 runs passed with `STORAGE_DRAW=0`).
2. Find the cause. Candidates (my notes, unproven): the style asks a tileset or zoom the saved pack does not hold; the
   TileStore is not attached to the map's source offline; the pack's style pack (sprites, glyphs) is missing.
3. Fix, then prove: the saved area draws its pictures in airplane mode after a cold start, on both phones.
   No proof pictures in git; cite the run in words.

## Findings (2026-12-17, n1_pixel_mapbox, `storage` scenario, `STORAGE_UPDATE=0`, new `STORAGE_ZOOMS=12,13,15` for extra zooms)
- Repro (Android): area saved fine (Mamquam, 152 MB, "Kept on this device"); in airplane mode the Corridors ground draws the
  paper, outline and water but no photos: the saved satellite covers **6.6 %** of the map's middle (bar 15 %). Logcat: about 100
  "Failed to load tile ... ERR_INTERNET_DISCONNECTED". One earlier download failed once ("2 of 11 resources", transient).
- TileStore (pulled from the phone, `files/.mapbox/tile_store`): tiles under dataset `mapbox.satellite`, variant
  `&pixel_ratio=2`, as tile packs (levels 2819 and 3121, the z11 and z12 roots); the stored TileJSON for `mapbox://mapbox.satellite`
  says tiles `mapbox://tiles/mapbox.satellite/{z}/{x}/{y}.png`.
- Attempt: the bounded source's template changed from `{y}{ratio}.webp` to the TileJSON's `{y}.png`: still 6.6 %. Not the cause.
- Lead 1 PROVEN: the same style with the unbounded `url: mapbox://mapbox.satellite` source (no `boundedTiles`) draws the saved
  area offline: **42.8 %** at z14 (z12 13.1 %, z13 24.8 %, z15 63.7 %), and the same after a cold start (moved 0.3 %). So the saved
  packs are good; the bounded `tiles`-template source (`corridorStyle.ts` `boundedTiles`, T1541) is not read from the TileStore offline.
- Lead 2 (zoom the pack does not hold): not the cause. The url source draws at z12-z15; the low z12 share is the narrow river.
- Why a `tiles` source misses is not known (the stored pack variant is `&pixel_ratio=2`; no template form tried matches it).
- The url source cannot be bounded (the engine ignores style bounds for a TileJSON url): online it would draw satellite everywhere
  from z11, against the design "normal map outside" (T1541). Fix options, none built, each a look-neutral change but a wiring one:
  (a) url source only while offline (a flag from the connection into `CorridorDraw`; a style swap when it flips online/offline);
  (b) find the `tiles` form the TileStore matches (variant `&pixel_ratio=2`), e.g. through Mapbox's own docs or a native probe.
- iOS not tried (no simulator run).

## Fix (2026-12-17/18, owner rule: one load path)
- `corridorStyle.ts`: the saved satellite's per-area source keeps the style source's own `url: mapbox://mapbox.satellite`
  plus `bounds` and `minzoom` (T1541's `boundedTiles` rewrite to a `tiles` template is gone). One path, no connection flag.
- Proved on n1_pixel_mapbox (the `storage` scenario, a hack build with the same runtime source: the style source returned as it
  is): offline saved satellite **42.8 %** (was 6.6 %; z13 24.8 %, z15 63.7 %), the same after a cold start; ONLINE 40 km from
  every saved area the Corridors ground differs from the Map's by 4.4 % (the new `STORAGE_OUTSIDE` check, bar 5 %), and the
  picture shows no photo there. Tile requests are not logged by the engine, so "no request outside the bounds" is read from the
  picture, not counted. The final-code APK's own run was blocked by this Mac's network (live manifest unreadable); rerun the
  `storage` scenario once online to put the final build's figures here.
- iOS not tried.
