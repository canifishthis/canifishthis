# T1324 — How Windy keeps a shaded world map offline in so little storage, and what we can use
Status: OPEN — back in the catalogue (owner 2026-12-04, T1412: "add t1324 to open" (after the engine decision, T1155)); was: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1324 | How Windy keeps a shaded world map offline in so little storage, and what we can use | OPEN | — | all (Claude); see the catalogue (T1412) |

Owner 2026-11-29: "look into why (How does windy use so little memory/storage. When I view app without internet it still has a shaded topo map of the world? That is crazy) to see if there are things we can use for it to reduce our storage footprint."
Work: 1. measure ours first: the app's size on a phone by part (app bundle, basemap, regulation tiles, depth, run timing, fonts, sprites, stores), on Android and iOS, after a fresh install and after one update. 2. how such apps do it, from public sources and by looking at the installed app's files (no reverse engineering of code): a low-zoom raster or vector world bundled at a few MB, hillshade at coarse zooms only, modern image formats (WebP, AVIF), aggressive vector simplification by zoom, tiles fetched and cached on demand past the bundled zooms. 3. what applies to us, each with its saving in MB and its cost: coarser bundled basemap zooms with the rest on demand, a shaded relief layer at low zoom, fewer font ranges, per-region downloads, smaller depth and run-timing files, dropping what a release no longer reads. Nothing third-party is fetched at run time (self-host everything).
Acceptance: a note with the measured sizes and a ranked list (saving, cost, risk); the owner's pick becomes its own tickets.
Findings 2026-12-06 (measured sizes, the z12 builds, trims, update churn): `T1324-files/findings.md`.
Depends: the map engine decision (T1154 line; T1322's numbers). Size: M. Owner: picks from the list. Default: n/a.
Owner 2026-12-06, asked with web + phone pictures of today | A 317 | B 282 | C 226 | D 212 MB of tiles (`T1324-files/findings.md`):
- Size option: "any reason to not choose D?"; told the costs (forest blur, per-theme rasters, brotli decoders for
  14 MB over C), then: "lets do D then the blur really didnt seem bad?". Picked D; tickets T1438-T1448.
- Small creeks at z12: "Hide until z13 (Recommended)": the style hides small creeks below z13 as today; they stay in the file.
Order: T1438 + T1439 in one release (z12 top, the style enlarges past it); then the trims T1440, T1441, T1442, T1444;
T1443 (forest picture layer) then T1445 (brotli); T1446 (stable keys) then T1447 (patch updates); T1448 any time.
Stack: ~243 MB on the phone (212 tiles + ~31 data). Under ~200 needs the small-creek trim (-29 MB): not asked.
