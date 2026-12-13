# T1541 — The Corridors layer: the normal map outside the saved satellite

Status: DONE — 397326dd5 — satellite only inside a saved corridor, Map look outside; as picked, phone pictures in the ticket; merged (#846)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1541 | Corridors layer, z11 and up: satellite only inside a saved corridor's outline; the Map layer's look outside | DONE | 397326dd5 | — |

Source: T1501's open question, answered by the owner 2026-12-11.

## Owner

- [x] 2026-12-11 — T1501: on the Corridors layer at z12.5, what shows outside the saved corridor's outline (today:
  plain paper)? → "A: normal map outside (Recommended)". The Corridors layer keeps the Map layer's ground outside; the saved satellite
  shows only inside the outline. #837 merges with today's look; A comes in its own PR (this ticket).
- [x] 2026-12-11 — Corridors outside the outline is beige, not the Map layer's green; OK? → "Needs the green woods".
  Outside the saved outline must match the Map layer's ground; build it and show him before it ships.
- [x] 2026-12-12 — Green woods as built (Map layer's ground and sea outside the saved satellite, online and offline); ship it? →
  "Yes, ship it (Recommended)". #846 ships after one review; the z11 edge line and uncopied runway lines go to a follow-up.

## What is built

- Mapbox cannot clip a raster to a polygon, nor cut a hole in a tile's fills. So:
  - each corridor's satellite is its own raster source BOUNDED to the corridor's area (its box snapped out to the z11 tile
    grid, the imagery's 256 px tiles at the first zoom satellite is drawn: from z11 in, the satellite drawn is exactly the
    area);
  - over it, in the area and outside the outline, the basemap's paper, then a copy of each basemap ground layer from `earth`
    to the first road (land cover, woods and parks, land use, water and sea, the basemap's river lines), drawn with the
    layer's own paint and filter on the basemap's own features, read from the phone's basemap archive (local: offline too)
    at z13 (less for a long river: at most 256 tiles), each clipped to its tile, the outlines cut out
    (`map/src/native/corridorGround.ts`, `useCorridorGround.ts`);
  - the bounded satellite names its tiles (`mapbox://tiles/mapbox.satellite/{z}/{x}/{y}{ratio}.webp`): a source read by
    its TileJSON url takes the TileJSON's bounds (the world) and the engine ignored the style's (measured 2026-12-11: the
    satellite went on past the area at z11). The cutting is in core (`@app/core/corridor-ground`), the reading in the map;
  - outside the areas no satellite is drawn and the real basemap shows; the roads, buildings, names and all of ours draw
    over everything as on the Map layer.
- Cost (measured): Mashiter Creek's ground is 16 basemap tiles, 841 shapes, 0.4 s on the test phone. A long river froze
  the map on the phone (the Squamish River, about 100 km, seeded: every shape cut against the whole outline, all tiles in
  one go); now each tile's shapes are cut against the outline's part in that tile alone, and the thread is let go between
  tiles (a 100 km river of busy tiles: 0.27 s in node).
- Review fixes (2026-12-12): each corridor's own zoom within the tile budget, one over it even at z11 gets the paper alone
  (reported once); a shape the clipping library refuses is dropped (paper shows) and reported once, never the whole
  ground lost; no antialiasing on the copied fills (no hairlines at the read tiles' edges); lines split where they cross
  an outline; a hole in a basemap shape is kept (tested).
- First version (beige outside: one paper fill over the satellite) shown to the owner: "Needs the green woods" (above).
- `basemapInUse` keeps "map" for the Corridors layer; the satellite is read from the corridor's offline packs.
- Until the ground is read (a moment, once per set of corridors) no satellite is drawn; a failure is reported (W46) and
  the corridors draw without satellite, never the satellite over the whole map. A style with no `earth` or road layer:
  reported, no satellite.
- Not copied: the basemap's runway and taxiway lines (its `roads` layer) between the two; inside an area outside the
  outline an airport's runway lines are missing.
- Tests: `corridorGround.test.ts` (area snap, tiles read, woods everywhere but inside, lines cut, properties, zoom budget),
  `corridorStyle.test.ts` (order, bounds, copies' filters and paint, no ground yet, no road), `imagery.test.ts`,
  `corridors.test.ts`.
- Phone pictures: testbed `t1541-shots` (a real Standard save of Mashiter Creek; Corridors at z11, z12.5, z14 online,
  z12.5 and z14 in airplane mode; the Map layer at z12.5 to compare; the Squamish River seeded at its mouth on Howe Sound,
  z11 and z12.5, for the sea).
