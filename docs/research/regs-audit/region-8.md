# Regs audit, Region 8 (Okanagan): what the app shows vs the synopsis

Read only. Source: `data/source/bc_copyright/fishing_synopsis.pdf` (2025-2027), Region 8 pages: PDF pages 74-77
(printed 68-71), read as page pictures (the row bands), not from the parsed rows. App side: release `r-b533cb47afd5`
on staging (published 2026-12-15), read with `pipeline.deliver.store.release.province_store` over the downloaded
`water`, `regs-*` and `regs-sid` files (every file's sha256 matched the manifest, and the decoded answers matched
`answers_sha256`). For each water: the rules its parts reach (`ruleset.reach`), the words the app shows (the display
rule), and where each rule starts and ends (the part labels and their main-stem metres from `part_line`).

Unsure counts as ✗. Waters go in synopsis order. Nothing under `data/` was changed.

## Status

Done 2026-12-17: the regional page (p.68) and all 107 water rows (p.69-71). Updated the same day after the second
review on PR #1051: I checked its points against the repo and they hold.

- 4 findings that change an answer or may: Mabel Lake, Christina Lake, Vaseux Lake lagoons, Shannon Lake netted part
  (table 1).
- 2 small boat-rule gaps that change no fish answer: Mara Lake, Rosemond Lake (table 1).
- 4 first-pass findings dropped: a ruling or a record already covers them (table 1b).
- 10 boundary points I could not check: this session has no map. They count as ✗ until someone checks them on a
  map (table 2).

## 1. Findings (wrong or unsure)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Mabel Lake | The Jan 1-May 31 closure is only an "in part, not yet mapped" note; the map and the answers show the lake open (second review: Mar 15, rainbow "Keep up to 5 a day here.") | "No Fishing south of a line between fishing boundary signs on the lakeshore approximately 800 m north of Shuswap River inlet, Jan 1-May 31" (p.70) | A closed area shows as open. My first pass wrongly put this in the ✓ list. |
| Christina Lake | The Mar 1-May 31 closure is only an "in part, not yet mapped" note; the answers show the lake open (second review: Apr 15, rainbow "Keep up to 2 a day here.") | "No Fishing north of a line between Bald and Knob Points, Mar 1-May 31" (p.69) | A closed area shows as open. My first pass wrongly counted it ✓. |
| Vaseux Lake | Row rules (no powered boats, bass 8, yellow perch 20) on Vaseux Lake (wbk:329459123) only | "VASEUX LAKE (including two lagoons on the west side of Okanagan River upstream of McIntyre Dam) 8-1" (p.71) | No lagoon is reached by the row (`book_name_links.json` binds Vaseux Lake only). If the lagoons are their own waters in the app, they show bass and perch closed and powered boats allowed. |
| Shannon Lake (netted-off portion) | Bass 8 and yellow perch 20 only on "Shannon Lake — proper" (wbk:-23). The netted-off portion (wbk:-15) shows bass and perch closed | "SHANNON LAKE 8-11 Bass daily quota = 8, yellow perch daily quota = 20" (p.71); the netted-off portion has its own row, without bass or perch | Unsure, no ruling found: the netted part is part of Shannon Lake, so the lake's quotas may hold there too. Owner's call. |
| Mara Lake (small) | "No powered boats south of the CPR bridge" is only an "in part, not yet mapped" note | p.70 | Not drawn. A boat rule only: no fish answer changes. |
| Rosemond Lake (small) | "No powered boats south of the CPR Bridge" is only an "in part, not yet mapped" note | p.70 | The same. |

## 1b. Dropped from the first pass (covered by a ruling or a record)

| water | first pass said | why it is not an app error |
|---|---|---|
| Headwater Lake #1 | could not confirm wbk:329459136 is lake #1 | `data/curated/waters/name_variants.json` names wbk:329459136 "HEADWATER LAKE #1" (BC Lakes Database, lake #1). The limit is on the right lake. Only the shown name, "Headwater Lakes", is less exact. |
| McRae Creek | falls about 2 km up, book says about 4 km | Already a book error for the Province: `BOOK-ERRORS-FOR-THE-PROVINCE.md` item 8; the 2.05 km point is the real falls. |
| Shuswap River | release-all may stop at Sugar Lake | Owner ruling E13 (Q19, `pipeline/docs/RULINGS.md`): "catch and release on the whole river; 'Mara Bridge to Sugar Lake' scopes only the exemption" (also docs/OWNER-RULINGS.md O16). |
| Similkameen River | Region 8 row reaches Region 2 and Region 3 | Owner rulings Z5 (water rows cross region lines), T13 and L22 (the ✱ row's exemption walks to its tributaries, Region 3 ones too). |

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
Chapman, Christina Creek, Chute, Clifford,
Conkle, Dobbin, Dry, Eastmere, Eholt Creek, Eneas Creek, Ellison, Five O'Clock, Frazer, Friday, Gallagher, Gardom,
Garnet, Goose, Granby River's tributaries, Hall Road (Mission) Pond, Harvey Hall, Haynes (on McCulloch Reservoir),
Hidden, Hydraulic (on McCulloch Reservoir), Idleback, Islaht, Jackpine, Jewel Creek (1.5 km below Jewel Lake), Jewel
Lake, Johnny, Kalamalka, Kentucky, Kettle River, Kettle River's tributaries, Kidd, Kump, Lambly, Larry, Link, Little
Pinaus, Loch Drinkie, Loon, Lost, Mabel (bull trout and hook rules; its closure is in table 1), Mara (fish rules: it also gets Shuswap Lake's
Region 3 row, as "See Shuswap Lake in Region 3" says), Martin, McCulloch Reservoir, Meadow, Minnow, Okanagan Lake, Okanagan River Oxbows, Osoyoos, Osprey, Pinaus,
Rickey, Robertson, Rose Valley Reservoir, Sandner Creek, Saturday, Sawmill (see Burnell), Shannon Lake
(proper), Silver, Sitkum Creek, Skaha, South, Square, Stony, Sugar, Sunday, Swan, Tee Pee Lakes (see Friday, Saturday,
Sunday), Tommy Lee, Thirsk, Trout Lake, Tuc-El-Nuit, Tulameen River, Twin Lakes (3 lakes), Unnamed lakes by Bluey Lake,
West Kettle River, West Kettle River's tributaries, Wood, Yellow.
