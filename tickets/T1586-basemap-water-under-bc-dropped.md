# T1586 — The basemap's own water inside B.C. dropped under the province map's waters

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1586 | The basemap's own water inside B.C. dropped under the province map's waters | OPEN | — | measure first, then look check in the app (34d if anything shows), rc.6 |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

Owner's idea, verbatim: "Could maybe drop the province map streams and lakes?"; picked: "Drop basemap's copy
(Recommended)". The province map's coloured streams and lakes stay (they are the answer anglers tap).

## Work
1. Measure: the basemap `water` layer is 18.1 MB (z12 8.9). Size what lies inside B.C. under the province map's lakes and
   stream polygons; the ocean and water outside B.C. stay. Estimate up to ~12 MB, not measured.
2. Check every place the basemap water still shows alone: satellite mode (`on-imagery.ts`, `water-copy.ts`), the web
   (MapLibre), tidal water, the corridor layers placed by the `water` layer (`native/corridorStyle.ts:87`), look-a.
3. The cut goes in the basemap build (`pipeline/deliver/tiles/basemap*.py`); shots in the app, web first then phone.
