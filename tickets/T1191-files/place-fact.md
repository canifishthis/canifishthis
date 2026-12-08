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
 "rb": {"lo": null, "hi": "7A"}}                 // an end that is also a REGION LINE: the region code(s) it bounds
                             //   ("7A" or "5|7A"); null otherwise (owner 2026-12-04, T1414: "(Region 7A boundary)")
```

## `display.areas` (static; one entry per area id used above)
`{"<area id>": {"kind": "eco_reserve|national_park|provincial_park|wma|no_access|chilkoot|other", "long": "Skeena River
Ecological Reserve", "short": "Skeena River Eco Reserve"}}` — `short` is the one place the short form is made
("[name] Eco Reserve" everywhere, owner 2026-11-26; "WMA"; "of Canada" dropped).

## `item_place(item_ord, j)` (water file; one row per item that is a search row; T1425)
```jsonc
{"v": 1,
 "same": ["<item id>", ...], // the OTHER items with the same display name (case-folded, spaces collapsed); [] when unique
 "regions": ["5"],           // the item's region set (item_area), as areaPhrase reads it
 "town": "<place id>",       // nearest core place of kind city/town/village (never one of the water's own name)
 "km": 12.3,                 // straight line from the town to the water's point (pointOfGeoRows), metres / 1000
 "dir": "NE",                // 8-point bearing from the town to the water
 "tell": "region"}           // the plainest qualifier that is unique among `same`: region | town | line | none
```
Only `same` non-empty items need `town` / `km` / `dir` / `tell`; others carry `{"v":1,"same":[],"regions":[...]}`.

## The closure line names the area (T1199 pick D, 2026-12-07)
A province closure rule shown on a card ("No fishing — in national parks") gets the area: rule→area link per part,
from `areas[].binds == "closes"`; the composer says "No fishing — in national parks (Yoho National Park)".

## Checks Python keeps (a failure stops the build by name)
every part has a row and a shape; every area id is in display.areas; a side part has `ch >= 1` and a non-empty `why`
(or it was folded, T1240); `tell` is unique among its `same` (or "none", listed).
