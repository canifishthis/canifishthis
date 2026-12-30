# T2132 — 33 stocked lakes get their name, and odd names are put right

Status: IN PROGRESS — built, in its pull request; it shows after the Mac's data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2132 | 33 stocked lakes get their name, and odd names are put right | IN PROGRESS | — | the Mac's data build; merge |

Release: this release
Affects: data

Source: the second bug hunt of 1.1.0 (n4-1, n4-4, n6-2, n6-3). Owner 2026-12-29, on the findings page: yes, "Only concern is the wrong
lakes do everything then double check wrong lakes with me. Give data on why you think that". The two wrong lakes are T2133.

## What changes
- **33 lakes** that GoFishBC stocks had no page and no name. They get the GoFishBC name with "Lake" after it (Lookout Lake in Colwood). Which
  lake each is stands with its proof in `data/curated/stocking/matches.json`. Diamond, Deep and Barton are "likely" there,
  not proven. **Silent Lake** (329321059) is "likely" too and is left out: a name would lift its spring closure (below), and only the lake code
  and a map pin say which lake it is.
- **Six of them change rules.** A nameless lake that a stream runs through counts as part of that stream (`flowing.fold_widening_ponds`, T679),
  so it had the stream's closure. With a name it is a lake again. The owner's ruling E90: a real lake keeps its own rules, with or without a
  name, and he sees the big ones on a map first. The book closes "any stream" and says (page 80) "streams: flowing waters (rivers, sloughs and
  creeks). Note that standing water behind a beaver dam on a stream is considered part of the stream." No source speaks of a beaver dam at any
  of the six; satellite pictures were not looked at. Measured by the Mac's trial build of 2026-12-29 against rc 3:

  | lake | closed before | book |
  |---|---|---|
  | Club, Cougar, Hudson Bay (Region 3) | January 1 to June 30 | page 28, "any stream in Region 3" |
  | Burns (Region 8) | April 1 to June 30; July 30 to September 15, noon to midnight (Granby River's tributaries) | pages 68 and 69 |
  | Norman (Region 8) | April 1 to June 30 | page 68 |
  | Seven Mile (Region 4) | April 1 to June 14 | page 34 |

  None is closed now. The limits, sizes, hook and bait rules of a stream become those of a lake; Cougar and Hudson Bay Lake also stop being
  Class II water (the Thompson's tributaries, ruling Li5c). Why each is the right lake: Club (12.7 ha), its survey of 1977; Norman (3.0 ha), the
  place and stocking table of its 1996 plan; Seven Mile (3.9 ha), the recreation site at its west end; Burns (6.7 ha), a recreation site on its
  shore and Burns Creek runs through it; Hudson Bay (34.9 ha), GoFishBC's pin and a recreation site; Cougar (5.7 ha), GoFishBC's pin, and the
  FWA's Cougar Creek runs through it. Cougar's proof is the weakest.
  The owner looks at them on the findings page (`chk-lakes`) before this is merged.
- **Two lakes called Norman**: the official one is a sliver by Baker Lake (wbk 329461379); the stocked one is the long lake on Good Creek about
  1 km west (wbk 329459481), by the position, shape and stocking table of its 1996 plan. The card asks the owner whether both keep the name.
- **21 short stream pieces are new on the map**: 18 little creeks the leaf prune drops until the lake below them has a name, and 3 side channels
  of the White River's forks, which the loop prune keeps because the forks' search names count as a name of their own (`_has_own_name`; read in
  the code, not re-run). Their rules are the book's: the spring closures, "Premier Lake's tributaries", the East White row, and the
  Similkameen row with its tributaries.
- **Spelling**, by rule in the one caser (`place_names.mend_mixed`): a lost space ("HelenaLake"), a capital after an apostrophe ("Cat'S Eye"),
  compass letters ("Sw Denison") and Mc ("Mccrae").
- **Odd names**: the lake shown as "3296" is "Unnamed lake" and still found by its number; the pond by Vaseux Lake is "Vaseux Lake lagoon";
  "Fish Lake (unnamed lake approx. 2 km northwest of McClinchy Lake)" is "Fish Lake".
- **For search**: Maydoe Lake, East Fork White River, North Fork White River.

## Left as they are
Names that are a chart's title for several lakes ("1-Nonie Lake 2-North Cariboo L. 3-South Cariboo L.", "Jade L. & No.1 & 3" twice, "Serpent
L. & No. 9", "Bleeker L. No.3 L. Roche Lake Group"): which lake is which has to be read off the chart first.

## For the Mac
1. Search after the build: "lookout lake" (one in Colwood), "helena lake", "maydoe lake", "3296".
2. `python -m pipeline.stocking.matches` names the `absent` marks that can come off now.
3. The binding diff: the six lakes above change and nothing else does by name: more lakes are called Bear, Long, Loon or Summit Lake now.
