# T1664 — Seeley Creek's row stops at Seeley Lake

Status: IN PROGRESS — built 2026-12-23, waits for the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1664 | Seeley Creek's row stops at Seeley Lake | IN PROGRESS | fix(T1664) | waits for the data build, the diffs and the Mac test |

Release: this release
Affects: data

Owner 2026-12-22, a tap on his findings page, q-answers-4, "Should the Seeley Creek rule stop at the lake, or cover the whole creek?":
**"Stop at the lake"**.
Pulled into the next release's one data build on 2026-12-22 by the coordinating chat, now that he has ruled on it. He can take it out.

## Why
Book p.53: ""SEELEY" CREEK (outlet of Seeley Lake): Bait ban; open all year, no minimum size for trout". The app also opens the 2.6 km
above the lake, January 1 to June 15, when Region 6 closes it. He ruled the same for Healy Lake (O13): "yes to bleow the lake but make
sure you use global extent for this not rule level".

## The change
Give the row (`r6:seeley_creek_outlet_of_seeley_lake@6-9`, water `wsc:400-426207-245962`) one extent, downstream of Seeley Lake
(`wbk:329229736`), as Healy's outlet row has. The three rules stay `whole`, which means the row's own reach. Above the lake the creek
takes Region 6's rules.
The creek is one part today, "through 1 lake", so check that the lake cut really lands.
It does: in the live release the creek is cut at 2.04 km (the lake's outlet) and 2.62 km (its inlet).

## Built (2026-12-23)
The row has the one extent, `downstream_of` `seeley_creek__seeley_lake`; the rules are untouched. That id follows the build's own naming,
but only the Mac's registry can show it. A wrong id stops the reach run, which names the row.
Above the lake the creek takes Region 6's rules. `test_t1660_t1664_stop_at_the_lake.py`; RULINGS E47.

## Done when
- A test pins the creek below the lake open all year with a bait ban, and the creek above it closed January 1 to June 15.
- The binding diff shows only the 2.6 km above the lake and its creeks.
