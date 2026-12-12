# T1541 — The Corridors layer: the normal map outside the saved satellite

Status: IN PROGRESS — 0.12.1. Built (PR feat/T1541-corridors-map-outside): proposal A as picked.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1541 | Corridors layer, z11 and up: satellite only inside a saved corridor's outline; the Map layer's look outside | IN PROGRESS | — | review, phone pictures |

Source: T1501's open question, answered by the owner 2026-12-11.

## Owner

- [x] 2026-12-11 — T1501: on the Corridors layer at z12.5, what shows outside the saved corridor's outline (today:
  plain paper)? → "A: normal map outside (Recommended)". The Corridors layer keeps the Map layer's ground outside; the saved satellite
  shows only inside the outline. #837 merges with today's look; A comes in its own PR (this ticket).
- [x] 2026-12-11 — Corridors outside the outline is beige, not the Map layer's green; OK? → "Needs the green woods".
  Outside the saved outline must match the Map layer's ground; build it and show him before it ships.

## What is built

- Mapbox cannot clip a raster to a polygon, so the corridor's satellite goes in the style just above the Map layer's
  ground fills (earth, parks, land use, water) and under the first road layer (`roads_tunnels*`), with the existing
  "plain" mask (the map's ground colour, outside every saved outline) drawn over it. Inside the outline the satellite
  shows; outside, the mask hides it and the roads, names, rule lines and our parks and lakes draw on top as on the Map
  layer. Outside loses only the basemap's park, land-use and sea tints (the mask is the ground colour).
- `basemapInUse` keeps the base on "map" for the Corridors layer: the satellite is the corridor layer's own raster,
  read from the offline packs (no network needed).
- If the style has no road layer, the corridor imagery is not drawn and a W46 report is sent (never a wrong order).
- Tests: `corridorStyle.test.ts` (the order; the no-road case), `imagery.test.ts`, `corridors.test.ts`.
- Phone pictures: testbed `t1541-shots` (a real Standard save of Mashiter Creek; Corridors at z11, z12.5, z14 online,
  z12.5 and z14 in airplane mode; the Map layer at z12.5 to compare).
