# T1913 — Four ponds with a depth chart are in the app by name

Status: IN PROGRESS — built 2026-12-24, waits for the atlas and data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1913 | Four ponds with a depth chart are in the app by name | IN PROGRESS | feat(T1913) | the data build and its checks (below); the printed depths go in with the other chart depths |

Release: this release
Affects: data

Source: matching every depth chart to its lake (T1648). Four charts had no lake in our list.

## Owner

- [x] 2026-12-24 — q-charts-14, "Add the four ponds that have a depth chart but no shape in our map?" → **yes, "Makes sure they are added like other lakes"** (2026-12-24, on his findings page).
- [x] 2026-12-24 — "Kingswood Pond is on private land in North Saanich. I kept it in because you said yes to all four. Tell me if you want it left out." → **"That sounds good"** (2026-12-24, in the thread).

## What was found: the map already has all four shapes
The card said that our map has no shape for them. The Province's Freshwater Atlas, which our map is built from, does: the OpenStreetMap shapes of Shaw,
Kingswood and Sherwood are copies of the same outlines (99 to 100 % the same). They were missing only because the Atlas gives them no name, and a lake with no
name gets no page. So nothing is drawn: a second shape would lie on top of the first. Each takes its chart's name, the way T1296 named seven charted lakes.

| pond | Atlas lake | size | chart | why this lake |
|---|---|---|---|---|
| Shaw Lake, Galiano Island | `wbk:329676604` | 0.43 ha | 00265001 (1984) | the Province's fish database calls lake 00002VICT "SHAW"; printed place; outline 88 % |
| Kingswood Pond, North Saanich | `wbk:329676763` | 0.21 ha | 00091101 (1979) | outline 92 %; size and shoreline agree; printed place about 70 m away (NAD27) |
| Marie Lake, by Lake Lucille | `wbk:329533184` | 0.38 ha | 00265901 (1953) | the Province's chart list puts this chart on lake 00403SQAM, "MARIE" in its fish database; outline 86 %, only after scaling |
| Sherwood Pond, Metchosin | `wbk:329676629` | 0.39 ha | 00204901 (1983) | already in the app under this name |

- Shaw Lake is a hole in marsh 328943451, not under it: the two shapes do not overlap. The marsh needs no change.
- Marie Lake: the Atlas outline is used, so no OpenStreetMap licence is needed. The chart prints 1.84 acres (0.74 ha), about twice the Atlas outline.
- Kingswood Pond: the Province's database also puts this name on lake 00078VICT, 1.6 ha, 1 km east (`wbk:329676418`). The chart's pond is 0.23 ha, so that
  lake stays unnamed. The pond lies on a private parcel in North Saanich.
- No row of the book names any of the four. They take the general rules of Regions 1 and 2.

## Printed depths
Kingswood 5 m (mean 2.2 m, 1979), Shaw 5 m (mean 3.2 m, 1984), Marie 19 feet = 5.8 m (mean 10 feet = 3.0 m, 1953; an earlier note said 18 feet; already in the lake surveys table), Sherwood 2.5 m (mean
0.8 m, 1983). They go in with the other chart depths, not here.

## Checks after the atlas and data build
- Must change: `wbk:329676604`, `wbk:329676763` and `wbk:329533184` are waters named "Shaw Lake", "Kingswood Pond" and "Marie Lake", kind lake, found by search.
  Shaw and Kingswood in MU 1-1, Marie in 2-6, each with its region's general rules.
- Look at: Kingswood Pond may show "Project curation (owner decision)" as the source of its name and no chart link, as Sherwood Pond does today. The name and the
  search work; that source rule is older than this ticket.
- Must not change: `wbk:329676629` is still "Sherwood Pond"; `wbk:329101341` is still "Shaw Lake", and the three other Marie lakes keep their names and rules; marsh
  328943451 is drawn as before; the number of added lakes; no book row binds to other waters.
- Tests: `test_t1913_chart_ponds.py`.
