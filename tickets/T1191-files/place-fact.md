# T1191 + T1425: the place facts (v1), the contract between Python and the one composer

Batch 6 (b012/6-naming), 2026-12-08. Python writes FACTS only; `app/packages/core/src/place/` composes every word.
Design: night notes `naming-model-design/README.md` (2026-11-26), with the owner's later rulings (T1191 "What the
owner ruled", T1199 pick D of 2026-12-07, T1425). Display version stays 20: everything here is ADDITIVE, every old
column keeps its meaning, an installed 0.11.x app reads the release as before.

## `part_place(item_ord, part_ix, j)` (water file; one row per part)
`j` is JSON:
```jsonc
{"v": 1,
 "shape": "stem",            // stem | side | piece (a lake piece) | outside (outside B.C.) | tidal
 "ch": 0,                    // side: the number of channels in the part (>= 1); 0 otherwise
 "areas": [                  // every catalogue area the part is wholly in, and "part" ones only where the area's rule binds
   {"a": "<area id>",        //   a key of display.areas
    "in": "whole",           //   whole | part. A CUT area (eco reserve, national park, no-access land, Chilkoot) is
                             //   binary for a stream (T1199: the cut decides); "part" there only for a LAKE (never cut)
    "binds": "closes"}],     //   closes | rules | null: the area's rule (rule_extent area_id, or the Province's
                             //   eco reserve / national park closure) binds this part
 "why": [{"kind": "area", "a": "<area id>"}],   // side parts: why it is not folded into its host. kinds: area | drains
                             //   ("w": the item id it drains to) | tidal | outside | access. [] for stem parts
 "around": ["<area id>"],   // (T1759) stem parts, only where there is one: the areas that close another part lying INSIDE
                             //   this one, between its own two ends ("… → Source, except Nimpkish River Eco Reserve")
 "rb": {"lo": null, "hi": "7A"}}                 // an end that is also a REGION LINE: the region code(s) it bounds
                             //   ("7A" or "5|7A"); null otherwise (owner 2026-12-04, T1414: "(Region 7A boundary)")
```

## `display.areas` (static; one entry per area id used above)
`{"<area id>": {"kind": "eco_reserve|national_park|provincial_park|wma|no_access|chilkoot|other", "long": "Skeena River
Ecological Reserve", "short": "Skeena River Eco Reserve"}}` — `short` is the one place the short form is made
("[name] Eco Reserve" everywhere, owner 2026-11-26; "WMA"; "of Canada" dropped).

## `item_place(item_ord, j)` (CORE file, beside `item` / `item_area` / `place`; T1425)
`{"v": 1, "pt": [lon, lat]}`: the water's point as `pointOfGeoRows` defines it (of its parts' midpoints, the one
nearest the centre of the water's box), written only for search items whose display name (case-folded, spaces
collapsed) is shared with another. Python ships the point only: the qualifier ("12 km NE of Williams Lake") is
composed by the app's `tellPlacesApart` (T972, `searchIndex.ts`), the one implementation (T1425: "Reuse it, do not
write a second one"); the region set is the search row's `regions`.

## The closure line names the area (T1199 pick D, 2026-12-07)
A province closure rule shown on a card ("No fishing — in national parks") gets the area: rule→area link per part,
from `areas[].binds == "closes"`. A national park line keeps its words and names the park after them: "Closed unless
opened by Parks Canada — a national park fishing permit is required. (Yoho National Park)"; an eco reserve's "No
fishing." takes the reserve in place of the kind: "No fishing in Skeena River Eco Reserve." (owner 2026-12-08).

## Shared names (T1425 pick B, owner 2026-12-08)
Every water of a shared name says its region and the town it is near (the search row's `describeBy` town): "Cariboo ·
near 100 Mile House"; where those words still read alike, the km line from the nearest town (`tellApart`) takes the
town's place. No count, no same-name badge (`sameNameLines`).

## Checks Python keeps (a failure stops the build by name)
every part has a row and a shape; every area id is in display.areas; a side part has `ch >= 1`; every shared-name
search item has an `item_place` row. A side part with an empty `why` is a WARNING listing every such part, and the
build goes on (owner 2026-12-08; T1240 folds them).
