# T1832 — Frog, Redfern and Squirrel lakes get their rules, and Katherine Lake's rule moves to the right lake

Status: IN PROGRESS — built 2026-12-23, waits for the atlas and data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1832 | Frog, Redfern and Squirrel lakes get their rules, and Katherine Lake's rule moves to the right lake | IN PROGRESS | fix(T1832) | waits for the data build, its diffs and the Mac test; it needs a new atlas |

Release: this release
Affects: data

Source: Dawson, 2026-12-22: "can we look for the last few waterbodies in the regulations we havent found?" (T708, Work 8 holds the search before that).

## Owner

- [x] 2026-12-23 — q-lakes-1, "Is this the Frog Lake of the book?" → **"Yes"**, on his findings page.
- [x] 2026-12-23 — q-lakes-2, "Move the rule to the bigger Katherine Lake?" → **"Yes"**, on his findings page.
- [x] 2026-12-23 — "Put Redfern Lake's rule on the small lake near Deception Lake?" → **"Yes, use this lake"** (card in the thread).
- [x] 2026-12-23 — "Which lake should get Squirrel Lake's rule?" → **"Both lakes"** (card in the thread; the other choices were only the 77 ha one, only the 30 ha one, neither).

## Why
| row (book 2025-2027, Region 5, p.45 unless said) | words | before | now |
|---|---|---|---|
| FROG LAKE 5-6 | "No Ice Fishing; trout daily quota = 1; bait ban, single barbless hook" | no lake: shown nowhere | `wbk:329021836` (22.1 ha) and `wbk:329021863` (14.1 ha) |
| KATHERINE LAKE 5-15 | "Trout/char daily quota = 2; bait ban, single barbless hook" | `wbk:329098146`, 3.2 ha, in 5-2 | `wbk:329184498`, 45.1 ha, 111 km away |
| REDFERN LAKE 5-15 (p.46) | "Trout daily quota = 2; bait ban, single barbless hook" | no lake: shown nowhere | `wbk:329355288`, 2.6 ha |
| SQUIRREL LAKE 6-1 (Region 6 p.53; copy in Region 5 p.47) | the same words | no lake: shown nowhere | `wbk:329126717` (77.1 ha) and `wbk:329126778` (29.6 ha) |

## Evidence: Frog Lake (name: high; that the rule means this lake: good, not printed anywhere)
- The Cariboo Chilcotin Land Use Plan's lakes database (openmaps `WHSE_LAND_USE_PLANNING.RMP_PLAN_NON_LEGAL_POLY_SVW`, feature CAR_27_23041):
  LAKE_NAME "Frog Lake", WB_KEY_WG "01504ATNA". Its 37.6 ha outline covers both parts.
- Crown land file 5406307, a camp whose parcel is about 600 m from the lake (`WHSE_TANTALIS.TA_CROWN_TENURES_SVW`): "THAT PARCEL OR TRACT OF LAND IN THE
  VICINITY OF FROG LAKE, RANGE 3, COAST DISTRICT, CONTAINING 2.0 HA+/- (SATELLITE CAMP) SITE 3".
- The same database puts Secret and Hidden lakes on the lakes accepted in T708. The plan's other two lakes called Frog are in 5-2 and 5-14.
- Against: no survey prints the rule beside this lake; the official names list has no Frog Lake here.

## Evidence: Katherine Lake (sure: high)
- [The 1998 survey](https://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=32529) of the unnamed lake it calls Katherine, code 01631HORS, "Management Unit 5-15", PDF
  page 60: "98/99 Fishing Reg's: Trout/char daily quota = 2, single barbless hook, bait ban." The plan's database names it too.
- Gotchen and McNeil lakes, on each side, carry the same words in the book.
- Against: the small lake has the official name (GNIS 11358) and lies 0.6 km from 5-15. That is why it was linked.
- 105 Region 5 lake names were compared with the plan's list. This was the only one proven wrong. Grassy Lake (5-1) and One
  Lake (5-13) have another name in the plan, but the book's own words or the atlas support our link. 108 Mile Lake has no code there.

## Evidence: Redfern and Squirrel lakes (names: high; which Squirrel: not known)
Source: the Province's fish database, [FIDQ Single Waterbody Query](https://a100.gov.bc.ca/pub/fidq/viewSingleWaterbody.do); its name search also reads "Alias Names".
- Redfern: lake 00193MAHD, "6357, REDFERN LAKE", in 5-15 at 52.1089, -120.5943, on a small stream into Ruth Redfern Creek, 1.5 km from Deception Lake, whose rule has the
  same words. The database's only other Redfern Lake is the 7-42 one. Against: it is tiny, and no survey or fish record was found.
- Squirrel: 00898EUCL "LAKE #24, SQUIRREL LAKE" (53.0066, -125.3349) and 00911EUCL "SQUIRREL LAKE" (53.0067, -125.3645), both in 6-1, on Chipmunk Lake's creek, 0.65 km
  apart. The other two are in 5-1 (01416MAHD, and Paddy, 01446MAHD). Against: the 1996 lake count (EcoCat 56529) lists one Squirrel and one Little Chipmunk, so one of the two
  may be Little Chipmunk. Both take the rule, so no angler breaks it; one lake may be too strict.
- Check of the source: the same search puts Chipmunk, Toms, Katherine and Goat lakes where we have them. It does not know Frog Lake.

## The change
- `book_name_links.json`: the rows link by the lake's key. `matched` in region-5.json and region-6.json follows. `name_variants.json`: the book's names go to these lakes.
- The small lake keeps its official name, and takes the region's general rules.
- **It needs a new atlas.** A lake with no name has no entry in the atlas's list of waters. A reach run on the old atlas stops at these lakes.
- Tests: `test_t1832_unnamed_lakes_of_the_book.py`; the T89 list of rules that bind no water is 10 shorter (18 to 8), and no row awaits a water. `test_dfo_salmon.py`'s not-found example
  is now Region 5's Squirrel copy.
- Left as it is: the review tool's hand-kept research list (`t89-awaiting-water.json`) still shows these rows, as it does Hidden, Secret and Square since T708.

## Done when
- The binding diff shows only this: both Frog Lake parts gain `frog_lake.r1` to `r4`; `katherine_lake.r1` to `r3` leave `wbk:329098146` for `wbk:329184498`;
  `wbk:329355288` gains `redfern_lake.r1` to `r3`; `wbk:329126717` and `wbk:329126778` gain `squirrel_lake.r1` to `r3`.
- The answers diff shows those lakes only. Any creek the ordinary rules reach from them is looked at, not assumed.
