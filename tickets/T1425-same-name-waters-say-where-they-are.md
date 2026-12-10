# T1425 — Waters that share a name ("Moose Lake") say so, and say where they are

Status: IN PROGRESS (b012/6-naming) — proposal A-D with web pictures (tickets/T1425-files/proposal/, 3caf29483) for the owner's pick; composer sameNameLines on proposal A (e3a4bd8b5); points in core item_place; owner pick B 2026-12-08 built: sameNameLines on B (fe52e6f71; where B still reads alike, as the two Peace Moose Lakes near one town, tellApart's km line takes the town's place), the release's map sameNameOfIndex + ui hook (b2e61e30d), web titles on it (4fbb737e6); card line and search rows in a ui lane; no badge (dropped); left: the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1425 | Waters that share a name ("Moose Lake") say so, and say where they are | IN PROGRESS (b012/6-naming) | 3caf29483, e3a4bd8b5 | his pick; badge UI; web titles |

Source: owner 2026-12-05: "we should add a warning badge for waterbodies that have a name with many options like moose
lake that there are other waterbodies with same name. also the name should say the region in it on the card. if that
isnt unique then nearest town? thoughts? add as ticket for 0.12.0 this is so people opening regs by searching
something like moose lake bc fishign regs doesnt get confused to the regulations opening".

## The problem
Someone searches the web for "moose lake bc fishing regs" and lands on one water's page. BC has many Moose Lakes, and
nothing on the page says this may not be theirs, or where it is. They may read the wrong regulations.

## The plan (Claude's view, for the owner's pick)
1. Count first: how many water names are shared, and by how many waters (per region too). Print the top names
   (Moose Lake, Fish Lake, Mud Lake, Trout Lake, Beaver Lake ...) and how many each tell apart with:
   (a) the region alone; (b) region + nearest town; (c) region + "12 km NE of <town>".
2. The qualifier, picked by the counts, the plainest that is unique:
   - Region first ("Moose Lake · Region 5 Cariboo"). Region numbers alone mean little to a visitor, so use the name.
   - When that is not unique, add the nearest town by distance and direction ("Moose Lake · 12 km NE of Williams Lake").
     The search index already does this for places (`tellPlacesApart`, `app/packages/core/src/searchIndex.ts`, T972):
     nearest city / town / village, then finer, then the next town out. Reuse it, do not write a second one.
   - Waters that span regions (the Blackwater) name the regions, as T1191's region-boundary labels do.
3. A badge on the card and the page: "There are 7 waters called Moose Lake in BC". A tap lists them, each with its
   qualifier, and opens the right one. Shown only when the name is shared. In plain words (ESL rule) and readable at
   the largest text (T1418).
4. The web pages: the page `<title>`, the heading and the meta description carry the qualifier ("Moose Lake (12 km NE
   of Williams Lake, Region 5) fishing regulations"). A search result then shows which lake it is before the click,
   and Google sees separate pages, not duplicates.
5. Search in the app: same-name rows already need telling apart. Use the same qualifier there, so one rule gives the
   same words everywhere (owner rule: one fact, one composer).

## What done looks like
- The counts above, in this ticket, and a proposal with pictures (card, page, badge, web search result), whole
  options. The owner picks the wording.
- Built in the T1191 composer (the name and its qualifier composed once, used by the card, page, search and web
  titles). Tests: every shared name gets a unique qualifier, or the ticket lists the ones that stay alike and why.
- Both engines and web. The data side (nearest town per water) goes through a data build, so the binding diff is shown
  to the owner before the cut.

## Counts (2026-12-05)
Plan step 1, read-only, from the release the app ships today (`r-cb33c6f1a341`, LATEST). Full tables, the per-region
table, every line that stays alike and a hand check of Moose Lake: [counts.md](T1425-files/counts.md). Every number
comes from [counts.py](T1425-files/counts.py), read-only on the release folder; its docstring has the command.

**Definitions.**
- A water: one row of core `item` with `pieces > 0`, the rows the search index reads (`INDEX_ITEMS`): 19,793. One
  water is one item however many sections or parts it has. A lake cut into parts (Williston Lake — Nation Arm) is one
  water per part, each with its own name; the whole lake is not a search row.
- Same name: the exact display name, case-folded, spaces collapsed. The noun is part of the name, so "Moose Creek"
  and "Moose Lake" differ; the kind is not compared otherwise.
- Region: the water's regions from core `item_area`, as one set ("Regions 3 and 5", as `areaPhrase` says it). 57
  waters lie in two regions, 2 in three and 1 (the Fraser) in four; the 20 of them in shared names are all in two.
- The water's point: the app's (`pointOfGeoRows`, `app/packages/data/src/sql/shared.ts`): of its parts' midpoints
  (geo `part_geo`), the one nearest the centre of the water's box. 642 waters have more than one part.
- Nearest town: the nearest of core `place` with kind city, town or village (51 + 65 + 292 = 408 with a position),
  the T972 `ANCHOR_KINDS` over the rows search reads (`INDEX_PLACES`), never a town of the water's own name (as
  T972's `pool`: Williams Lake is not placed from Williams Lake; 15 shared waters). Not `item_near` (the search row's
  "near X", which takes hamlets and localities too and reaches only 25 km).
- (c) "12 km NE of <town>": straight-line distance (`metresApart`), rounded to the whole km ("under 1 km" below
  500 m), and the bearing from the town to 8 compass points, as `tellPlacesApart` does.
- Unique: no other water of the same name has the same region set (a), region and town (b), or region and line (c).
- Places: a name's waters linked when 5 km apart or less. A one-place group is a name all of whose waters stand
  together (Jennings Lakes, 72 lakes in one spot). Moose Lake, Fish Lake and the owner's other examples are all names
  found in more than one place.

**Totals.** 15,118 names. 2,257 are shared, by 6,932 waters (35 % of all). 1,304 names are shared by two waters,
488 by three, 186 by four, 279 by five or more. Of the 2,257: 1,971 names (5,752 waters) stand in more than one
place; 286 names (1,180 waters; 251 of them plural, "... Lakes") are one-place groups.

| qualifier | unique, of all 6,932 | names fully told apart, of 2,257 | of the 5,752 in several places | names, of 1,971 |
|---|---|---|---|---|
| (a) region | 4,183 (60 %) | 1,421 (63 %) | 4,182 (73 %) | 1,421 (72 %) |
| (b) region + nearest town | 5,615 (81 %) | 1,929 (85 %) | 5,596 (97 %) | 1,924 (98 %) |
| (c) region + km and direction | 6,020 (87 %) | 2,056 (91 %) | 5,688 (99 %) | 1,958 (99 %) |

**Top 15, names found in more than one place** (the 25 with most waters, one-place groups included, in counts.md):

| name | waters | places | unique by (a) | (b) | (c) |
|---|---|---|---|---|---|
| Twin Lakes | 23 | 11 | 0 | 0 | 11 |
| Long Lake | 21 | 20 | 5 | 19 | 19 |
| Boulder Creek | 15 | 15 | 2 | 15 | 15 |
| Summit Lake | 15 | 15 | 3 | 15 | 15 |
| Beaver Creek | 14 | 14 | 4 | 14 | 14 |
| Beaver Lake | 14 | 14 | 1 | 14 | 14 |
| Hidden Lake | 14 | 14 | 5 | 14 | 14 |
| Lost Lake | 14 | 14 | 3 | 14 | 14 |
| Bear Creek | 13 | 13 | 3 | 13 | 13 |
| Canyon Creek | 13 | 13 | 3 | 13 | 13 |
| Fish Lake | 13 | 13 | 2 | 13 | 13 |
| Wilson Creek | 13 | 13 | 4 | 11 | 13 |
| Moose Lake | 12 | 11 | 3 | 10 | 10 |
| Anderson Creek | 11 | 11 | 4 | 11 | 11 |
| Eagle Creek | 11 | 11 | 4 | 11 | 11 |

Also: Rainbow Lake 10 (3, 8, 10), Trout Lake 8 (3, 8, 8), Mud Lake 4 (2, 4, 4). The app ships 19,793 waters, not every
named water in BC. The biggest one-place groups: Jennings Lakes 72, Estella Lakes 65, Carey Lakes 22, Banks Lakes 17.

**Per region.** Inside one region, 157 (7B) to 525 (4) waters share a name with another water of the same region,
so the region alone cannot tell them apart; (c) makes 47 % (7A) to 74 % (4) of those unique. The biggest such names
are one-place groups (Jennings Lakes in 6, Estella Lakes in 7A).

**What stays alike under (c): 275 lines, 912 waters.**
- 247 lines (848 waters) are inside one-place groups: lakes a few hundred metres apart under one group name. Whole km
  and 8 directions cannot split them (201 of the 275 lines are under 1 km apart). No place line tells them apart.
- A stream name held by several items: Whiteswan Lake inlet stream (12), Schoolhouse Creek North (10), Empress Creek,
  Sussex Creek, Squamish Powerhouse Channel. Probably one stream in pieces or a same-named branch; not checked.
- 28 lines (64 waters) in names found in several places: mostly lakes side by side (Twin Lakes, Four Lakes, Cathedral
  Lakes); and far from any town a line is coarse: two Silt Lakes 4.8 km apart both read "111 km W of Atlin", two
  Moose Lakes 1.8 km apart "177 km W of Fort Nelson".
- With `tellPlacesApart`'s whole ladder (on a clash: tenths of a km, tens of metres, metres, then the next town out)
  6,930 of 6,932 are unique; the two left are Jennings Lakes. The lines it falls back to read in tenths of a km,
  tens of metres or metres.

**Other definitions barely move it.** The search key (accents and apostrophes off): +1 name, +2 waters. Name + kind:
−1 name, −7 waters. The point as the centre of all parts' box: (c) 6,030 instead of 6,020. The middle of the widest
part (this count's first reading; it moves 94 waters, the Fraser by 269 km): no total changes. Places linked at 2 km
or 10 km: 2,016 or 1,961 names in several places instead of 1,971.

**Seen in the hand check** (counts.md): a city's point is its centre, so Trout Lake in Vancouver reads "4 km E of
Vancouver"; the nearest town can be across water (Beaver Lake in Stanley Park: "3 km SE of West Vancouver"); some
villages are tiny OSM points (Nipit Lake, Duncan Bay).

Acceptance: the "What done looks like" list above, each item checked off here.

## Owner
- [x] 2026-12-08 — Which words tell same-name waters apart (proposal A-D, `T1425-files/proposal/overview.png`; A recommended)? → "B but we should dont the same name banner the region + near town is good i think" (2026-12-08). Reading: option B, the region and the nearest town on every shared name ("Cariboo · near 100 Mile House"), and NO same-name badge / banner. Build B's words in the composer (`sameNameLines`), the card, search and web titles; drop the badge and its list.
- [x] 2026-12-08 — How a shared-name water reads in the search rows (options A-D, web pictures `row-options-*`)? → "A
  (Recommended)" (2026-12-08). Reading: the row says "Lake · Cariboo · near 100 Mile House · MU 5-2", the B line
  between the kind and the management unit. Built in the ui lane (5846fb5ca), as picked.
- [x] 2026-12-09 — the 0.12.0 site build refused 8 pairs of alike lines (two "Wild Goose Lakes · 38.2 km W of 70 Mile
  House"); A ship #728 (36 lines change in 11 lake groups, none alike), B web "no. k" only, C wait → "A: Ship #728 (Rec.)".
