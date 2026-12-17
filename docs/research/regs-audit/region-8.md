# Regs audit, Region 8 (Okanagan): what the app shows vs the synopsis

Read only. Source: `data/source/bc_copyright/fishing_synopsis.pdf` (2025-2027), Region 8 pages: PDF pages 74-77
(printed 68-71), read as page pictures (the row bands), not from the parsed rows. App side: release `r-b533cb47afd5`
on staging (published 2026-12-15), read with `pipeline.deliver.store.release.province_store` over the downloaded
`water`, `regs-*` and `regs-sid` files (every file's sha256 matched the manifest, and the decoded answers matched
`answers_sha256`). For each water: the rules its parts reach (`ruleset.reach`), the words the app shows (the display
rule), and where each rule starts and ends (the part labels and their main-stem metres from `part_line`).

Unsure counts as ✗. Waters go in synopsis order. Nothing under `data/` was changed.

## Status

Done 2026-12-17: the regional page (p.68) and all 107 water rows (p.69-71).

- 6 waters wrong or unsure (table 1).
- 10 boundary points I could not check: this session has no map. They count as ✗ until someone checks them on a
  map (table 2).
- Everything else matches (list at the end).

## 1. Findings (wrong or unsure)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Headwater Lake #1 | "Engine power restriction 7.5 kW (10 hp)" on one of four app lakes named "Headwater Lakes" (wbk:329459136); the other three (wbk:329459171, 329459173, 329459183) have no row rule | "HEADWATER LAKE #1 8-8 Engine power restriction - 7.5 kW (10 hp)" (p.69) | Unsure: nothing in the release says wbk:329459136 is lake #1. If it is not, the limit is on the wrong lake. |
| McRae Creek | "No fishing" from the mouth up to "the falls/potholes": 2.05 km of creek (`part_line`) | "No Fishing downstream of falls situated approximately 4 km upstream of Christina Lake" (p.70) | The app's falls are about 2 km up, the book's about 4 km. If the book is right, about 2 km of closed creek shows as open. |
| Shuswap River | "Release all rainbow trout and char" on the whole river in Region 8 (parts 1-11), also upstream of Sugar Lake | One line: "Rainbow trout/char catch and release; exempt from spring closure from Mara Bridge upstream to Sugar Lake" (p.71) | Unsure: "from Mara Bridge upstream to Sugar Lake" may cover the release too. Then upstream of Sugar Lake the regional trout quota applies, not release-all. |
| Shannon Lake (netted-off portion) | Bass 8 and yellow perch 20 only on "Shannon Lake — proper" (wbk:-23). The netted-off portion (wbk:-15) keeps "No fishing for bass" and "No fishing for yellow perch" | "SHANNON LAKE 8-11 Bass daily quota = 8, yellow perch daily quota = 20" (p.71); the netted-off portion has its own row, without bass or perch | Unsure: the netted part is part of Shannon Lake, so the lake's bass and perch quotas may hold there too. The app shows it closed to bass and perch. |
| Similkameen River (and its tributaries) | The Region 8 row (rainbow and cutthroat release, bait ban Apr 1-Oct 31, spring closure lifted) also on the river's parts in Region 2: from the Region 2 boundary up to the top, about 44 km. Its tributaries get it too, and the exemption "lifts" Region 3's Jan 1-Jun 30 stream closure | "SIMILKAMEEN RIVER ✱ 8-2" in the Region 8 table only (p.71); Region 2 and Region 3 tables have no Similkameen row | Unsure: a Region 8 table row may not reach waters in Region 2 or 3. In Region 2 the app adds a bait ban; in Region 3 it lifts a closure the book may still hold. |
| Vaseux Lake | Row rules (no powered boats, bass 8, yellow perch 20) on Vaseux Lake (wbk:329459123) only | "VASEUX LAKE (including two lagoons on the west side of Okanagan River upstream of McIntyre Dam) 8-1" (p.71) | No lagoon is reached by the row. If the lagoons are their own waters in the app, they show bass and perch closed and powered boats allowed. |

## 2. Boundary points not checked (no map in this session; counted ✗)

The side of the point is right in each case (the rule is on the side the book names). Only where the point sits was
not checked.

| water | app's point | app's closed or changed stretch (main stem) | synopsis says (page) |
|---|---|---|---|
| Granby River | Burrell Creek confluence | 50.8 km downstream (bait ban Jul-Oct, rainbow release); upstream: exempt, bait ban Apr-Oct, trout/char 1 | p.69 |
| Mission Creek | falls at Gallagher Canyon | 21.8 km closed, mouth up to the falls | "No Fishing from falls at Gallagher Canyon to Okanagan Lake" (p.70) |
| Okanagan River | McIntyre Dam; Drop Structure No. 1 | exempt: 12.5 km from the lake outlet down to McIntyre Dam, and 1.4 km below Drop Structure No. 1 | p.70 ("about 1 km upstream of Osoyoos Lake") |
| Peachland Creek | Hardy Falls | 0.7 km closed | p.70 |
| Powers Creek | Hwy 97 bridge | 3.1 km closed | p.70 |
| Shorts Creek | Westside Road bridge | 2.2 km closed | p.71 |
| Shuswap River | Mara Bridge; Trinity Bridge signs; Sugar Lake | 6.3 km closed Mara Lake to Mara Bridge; 100 m at Trinity Bridge Jun 15-Nov 15 | p.71 |
| Trepanier River (app: Trépanier Creek) | Hwy 97C bridge | 4.1 km closed | p.71 |
| Trout Creek | rail trestle, Trout Creek Canyon | 3.1 km closed; exempt above | p.71 |
| Wap Creek | Frog Falls | closed Sep 1-Jun 30 below (Wap Lake left out); exempt above | p.71 |

## 3. Checked and right

Regional page (p.68): spring stream closure Apr 1-Jun 30; single barbless hook in streams; trout/char 5, 1 over 50 cm,
4 from streams with only 2 over 30 cm; brook trout 20 from streams; bull trout release from streams; bass closed;
burbot 2; crappie 20; crayfish 25; kokanee 5, none from streams; walleye 8; whitefish 15; yellow perch closed;
possession 2 daily quotas; Garnet Lake closure.

"Trout daily quota" rows (Chapman, Hall Road Pond, Idleback, Loch Drinkie, Martin, Shannon netted portion) show as
trout and char: that is the book's p.80 reading the pipeline already records (`catalogue_parts/species.py`), so not a
finding.

Waters (limits, sizes, dates, gear, species and extent as the book prints them): Alleyne, Arlington Lakes (6 lakes),
Ashnola River, Asp (China) Creek, Baird, Bighorn Reservoir, "Bluey Lake Potholes", Burnell (Sawmill), Butler, Chain,
Chapman, Christina Creek, Christina Lake (closure north of Bald-Knob line marked "not yet mapped"), Chute, Clifford,
Conkle, Dobbin, Dry, Eastmere, Eholt Creek, Eneas Creek, Ellison, Five O'Clock, Frazer, Friday, Gallagher, Gardom,
Garnet, Goose, Granby River's tributaries, Hall Road (Mission) Pond, Harvey Hall, Haynes (on McCulloch Reservoir),
Hidden, Hydraulic (on McCulloch Reservoir), Idleback, Islaht, Jackpine, Jewel Creek (1.5 km below Jewel Lake), Jewel
Lake, Johnny, Kalamalka, Kentucky, Kettle River, Kettle River's tributaries, Kidd, Kump, Lambly, Larry, Link, Little
Pinaus, Loch Drinkie, Loon, Lost, Mabel, Mara (also gets Shuswap Lake's Region 3 row, as "See Shuswap Lake in Region 3"
says), Martin, McCulloch Reservoir, Meadow, Minnow, Okanagan Lake, Okanagan River Oxbows, Osoyoos, Osprey, Pinaus,
Rickey, Robertson, Rosemond, Rose Valley Reservoir, Sandner Creek, Saturday, Sawmill (see Burnell), Shannon Lake
(proper), Silver, Sitkum Creek, Skaha, South, Square, Stony, Sugar, Sunday, Swan, Tee Pee Lakes (see Friday, Saturday,
Sunday), Tommy Lee, Thirsk, Trout Lake, Tuc-El-Nuit, Tulameen River, Twin Lakes (3 lakes), Unnamed lakes by Bluey Lake,
West Kettle River, West Kettle River's tributaries, Wood, Yellow.
