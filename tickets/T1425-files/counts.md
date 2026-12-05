# T1425 counts: the full tables (2026-12-05)

The summary and the definitions are in the ticket (`## Counts (2026-12-05)`). These are the longer tables behind it.
Release `r-cb33c6f1a341` (LATEST on 2026-12-05): 19,793 waters (core `item`, `pieces > 0`, the rows the search index
reads), 2,257 shared names holding 6,932 waters. "Places" = separate spots: the name's waters linked when 5 km apart
or less. (a) region; (b) region + nearest city, town or village, never one of the water's own name; (c) region +
"12 km NE of <town>".

Every number here and in the ticket comes from [counts.py](counts.py) (its docstring has the exact command; read-only
on the release folder). `--variant`, `--link-m` and `--dump` give the other definitions and the hand check.

## How many waters share each name

| waters with the name | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11-23 | 65 | 72 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| names | 1304 | 488 | 186 | 98 | 58 | 41 | 23 | 17 | 12 | 28 | 1 | 1 |

By kind: 3,783 streams, 3,129 lakes, 20 wetlands. 20 of the 6,932 lie in two or three regions.

## The 25 names with the most waters (both kinds of group)

| name | waters | places | regions | unique by (a) | (b) | (c) |
|---|---|---|---|---|---|---|
| Jennings Lakes | 72 | 1 | 1 | 0 | 0 | 1 |
| Estella Lakes | 65 | 1 | 1 | 0 | 0 | 0 |
| Twin Lakes | 23 | 11 | 6 | 0 | 0 | 11 |
| Carey Lakes | 22 | 1 | 1 | 0 | 0 | 0 |
| Long Lake | 21 | 20 | 9 | 5 | 19 | 19 |
| Banks Lakes | 17 | 1 | 1 | 0 | 0 | 1 |
| Dina Lakes | 16 | 1 | 1 | 0 | 0 | 1 |
| Gataga Lakes | 16 | 1 | 1 | 0 | 0 | 2 |
| Aldermen Lakes | 15 | 1 | 1 | 0 | 0 | 0 |
| Boulder Creek | 15 | 15 | 6 | 2 | 15 | 15 |
| Summit Lake | 15 | 15 | 7 | 3 | 15 | 15 |
| Beaver Creek | 14 | 14 | 8 | 4 | 14 | 14 |
| Beaver Lake | 14 | 14 | 6 | 1 | 14 | 14 |
| Fishing Lakes | 14 | 1 | 1 | 0 | 0 | 3 |
| Hamling Lakes | 14 | 1 | 1 | 0 | 0 | 0 |
| Hidden Lake | 14 | 14 | 9 | 5 | 14 | 14 |
| Lost Lake | 14 | 14 | 8 | 3 | 14 | 14 |
| Bear Creek | 13 | 13 | 6 | 3 | 13 | 13 |
| Canyon Creek | 13 | 13 | 6 | 3 | 13 | 13 |
| Fish Lake | 13 | 13 | 6 | 2 | 13 | 13 |
| Wilson Creek | 13 | 13 | 7 | 4 | 11 | 13 |
| Moose Lake | 12 | 11 | 6 | 3 | 10 | 10 |
| Whiteswan Lake inlet stream | 12 | 1 | 1 | 0 | 0 | 5 |
| Anderson Creek | 11 | 11 | 6 | 4 | 11 | 11 |
| Eagle Creek | 11 | 11 | 7 | 4 | 11 | 11 |

The owner's other examples: Trout Lake 8 waters (a 3, b 8, c 8), Rainbow Lake 10 (3, 8, 10), Mud Lake 4 (2, 4, 4).
The app ships 19,793 waters, not every named water in BC, so a name can count fewer here than on a map of BC.

## Per region

A water in two regions counts in both. "Inside the region" = another water of the same name in the same region, so
the region alone cannot tell them apart. The last column: how many of those (c) makes unique.

| region | waters | in a name shared in BC | sharing a name inside the region | such names | most | unique by (c) |
|---|---|---|---|---|---|---|
| 1 Vancouver Island | 2376 | 781 | 303 | 106 | Carey Lakes 22 | 202 of 303 |
| 2 Lower Mainland | 2044 | 662 | 218 | 88 | Schoolhouse Creek North 10 | 152 of 218 |
| 3 Thompson-Nicola | 2293 | 872 | 341 | 125 | Kame Lakes 10 | 237 of 341 |
| 4 Kootenay | 2824 | 1111 | 525 | 205 | Hamling Lakes 14 | 390 of 525 |
| 5 Cariboo | 2370 | 789 | 295 | 117 | Mission Ponds 8 | 215 of 295 |
| 6 Skeena | 3166 | 1013 | 427 | 146 | Jennings Lakes 72 | 297 of 427 |
| 7A Omineca | 1961 | 694 | 311 | 82 | Estella Lakes 65 | 146 of 311 |
| 7B Peace | 1231 | 418 | 157 | 51 | Gataga Lakes 16 | 93 of 157 |
| 8 Okanagan | 1576 | 612 | 198 | 79 | "Bluey Lake Potholes" 7 | 131 of 198 |

16 waters have no region in `item_area` (lower Fraser channels and sloughs: Annacis Channel, Deas Slough ...); none
of them shares a name.

## What stays alike under (c), in names found in more than one place

28 lines, 64 waters. The other 247 lines (848 waters) are inside one-place groups (Jennings Lakes and the like).

| name | region · line | waters | kind | farthest apart (m) |
|---|---|---|---|---|
| Summit Lakes | 5 · 49 km SE of Xeni | 6 | lake | 734 |
| Cathedral Lakes | 8 · 31 km SW of Keremeos | 3 | lake | 568 |
| Frog Lakes | 3 · 13 km NW of Barriere | 3 | lake | 735 |
| Serpent Lake | 4 · 13 km W of Spillimacheen | 3 | lake | 83 |
| Summit Lakes | 1 · 63 km S of Sandspit | 3 | lake | 617 |
| Bearpaw Lake | 4 · 40 km NW of Nakusp | 2 | lake | 322 |
| Cathedral Lakes | 4 · 7 km SE of Field | 2 | lake | 171 |
| Cathedral Lakes | 4 · 8 km E of Field | 2 | lake | 134 |
| Empress Creek | 2 · 6 km SE of Britannia Beach | 2 | stream | 569 |
| Four Lakes | 5 · 15 km S of Ocean Falls | 2 | lake | 421 |
| Four Lakes | 5 · 16 km S of Ocean Falls | 2 | lake | 731 |
| Four Lakes | 6 · 23 km NE of Telkwa | 2 | lake | 846 |
| Four Lakes | 6 · 24 km NE of Telkwa | 2 | lake | 1011 |
| Frog Lakes | 7B · 154 km E of Iskut | 2 | lake | 503 |
| Frog Lakes | 7B · 157 km E of Iskut | 2 | lake | 496 |
| Frog Lakes | 7B · 158 km E of Iskut | 2 | lake | 311 |
| Grassy Lake | 4 · 14 km NW of Slocan | 2 | lake | 192 |
| Long Lake | 6 · 31 km S of Burns Lake | 2 | lake | 1400 |
| Moose Lake | 7B · 177 km W of Fort Nelson | 2 | lake | 1826 |
| Silt Lake | 6 · 111 km W of Atlin | 2 | lake | 4834 |
| Twin Lake | 1 · 21 km NW of Duncan Bay | 2 | lake | 528 |
| Twin Lake | 5 · 16 km NE of 150 Mile House | 2 | lake | 1231 |
| Twin Lakes | 2 · 15 km N of Durieu | 2 | lake | 785 |
| Twin Lakes | 4 · 14 km S of Spillimacheen | 2 | lake | 215 |
| Twin Lakes | 4 · 2 km E of Nakusp | 2 | lake | 252 |
| Twin Lakes | 4 · 23 km NW of Field | 2 | lake | 409 |
| Twin Lakes | 4 · 23 km SE of Salmo | 2 | lake | 103 |
| Twin Lakes | 8 · 2 km SW of Nipit Lake | 2 | lake | 805 |

## Spot check: Moose Lake, by hand

Each water's point (the app's `pointOfGeoRows` over `geo` `part_geo`), its region (`item_area`) and line (c), as
`counts.py --dump "Moose Lake"` prints them. wbk:329619001 (1,412 ha) is Moose Lake in Mount Robson Park, Region 7A.

| item | region | point | (c) |
|---|---|---|---|
| wbk:328978029 | 3 | 51.6937, -120.3666 | 21 km W of Clearwater |
| wbk:329220412 | 4 | 50.9134, -116.4988 | 9 km W of Spillimacheen |
| wbk:329247797 | 4 | 50.1204, -115.5381 | 20 km E of Canal Flats |
| wbk:328987794 | 5 | 51.6356, -121.5904 | 20 km W of 100 Mile House |
| wbk:329018635 | 6 | 59.6045, -133.5578 | 9 km E of Atlin |
| wbk:329393461 | 6 | 57.9875, -129.3765 | 40 km NE of Iskut |
| wbk:329613021 | 6 | 53.0893, -125.3305 | 70 km N of Anahim Lake |
| wbk:329619001 | 7A | 52.9549, -118.9124 | 28 km NE of Valemount |
| wbk:329397730 | 7B | 55.2695, -121.2146 | 21 km NW of Tumbler Ridge |
| wbk:329565730 | 7B | 58.6726, -125.7546 | 177 km W of Fort Nelson |
| wbk:329565741 | 7B | 58.6563, -125.7524 | 177 km W of Fort Nelson |
| wbk:329632820 | 7B | 59.0714, -127.2299 | 119 km SE of Lower Post |

Trout Lake (8) and Beaver Lake (14) the same way (`--dump`): Trout Lake wbk:329532606 is the one in Vancouver
("4 km E of Vancouver"), wbk:329120715 (2,855 ha) the big one in the Kootenay ("46 km NE of Nakusp"); Beaver Lake
wbk:329676320 is in Saanich ("6 km N of Saanich") and wbk:329532620 in Stanley Park ("3 km SE of West Vancouver").
The independent review of #624 tested 7 of these points against the region polygons of the map's tile layer
(`data/generated/tiles/layers/region.geojsonl`, not the release): all 7 lie in the regions shown, and it confirmed the
areas of wbk:329619001 (1,412 ha) and wbk:329120715 (2,855 ha). Seen there: a city's point is its centre, so a lake
inside a city reads "4 km E of Vancouver", and the nearest town can be across water (Stanley Park reads from West
Vancouver).
