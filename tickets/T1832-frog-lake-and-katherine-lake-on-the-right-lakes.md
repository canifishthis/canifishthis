# T1832 — Frog Lake gets its rule, and Katherine Lake's rule moves to the right lake

Status: IN PROGRESS — built 2026-12-23, waits for the atlas and data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1832 | Frog Lake gets its rule, and Katherine Lake's rule moves to the right lake | IN PROGRESS | fix(T1832) | waits for the data build, its diffs and the Mac test; it needs a new atlas |

Release: this release
Affects: data

Source: Dawson, 2026-12-22: "can we look for the last few waterbodies in the regulations we havent found?" (T708, Work 8 holds the search before that).

## Owner

- [x] 2026-12-23 — q-lakes-1, "Is this the Frog Lake of the book?" → **"Yes"**, on his findings page.
- [x] 2026-12-23 — q-lakes-2, "Move the rule to the bigger Katherine Lake?" → **"Yes"**, on his findings page.

## Why
| row (book 2025-2027, Region 5, p.45) | words | before | now |
|---|---|---|---|
| FROG LAKE 5-6 | "No Ice Fishing; trout daily quota = 1; bait ban, single barbless hook" | no lake: shown nowhere | `wbk:329021836` (22.1 ha) and `wbk:329021863` (14.1 ha) |
| KATHERINE LAKE 5-15 | "Trout/char daily quota = 2; bait ban, single barbless hook" | `wbk:329098146`, 3.2 ha, in 5-2 | `wbk:329184498`, 45.1 ha, 111 km away |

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

## The change
- `book_name_links.json`: both rows link by the lake's key. `matched` in region-5.json follows. `name_variants.json`: the book's names go to these lakes.
- The small lake keeps its official name, and takes the region's general rules.
- **It needs a new atlas.** A lake with no name has no entry in the atlas's list of waters. A reach run on the old atlas stops at these lakes.
- Tests: `test_t1832_frog_and_katherine_lakes.py`; the T89 list of rules that bind no water is 4 shorter (18 to 14).

## Done when
- The binding diff shows only this: both Frog Lake parts gain `frog_lake.r1` to `r4`; `katherine_lake.r1` to `r3` leave `wbk:329098146` for `wbk:329184498`.
- The answers diff shows those lakes only. Any creek the ordinary rules reach from them is looked at, not assumed.

Not found, still in T708: Redfern Lake (5-15) and Squirrel Lake (6-1).
