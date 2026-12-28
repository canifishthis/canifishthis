# T1661 — Weaver Lake and Kootenay Lake: warn that one end is closed

Status: IN PROGRESS — built 2026-12-23, waits for the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1661 | Weaver Lake and Kootenay Lake: warn that one end is closed | IN PROGRESS | fix(T1661) | waits for the data build, the diffs and the Mac test |

Release: this release
Affects: data

Owner reading 2026-11-11, as T623 records it (F4): "part-of-lake closures (Shuswap, Quesnel, every lake like them): a clear warning
on the card for all such lakes now." RULINGS E2 says the same of any part nothing can draw: a note, never a colour on the whole water.
Pulled into the next release's one data build on 2026-12-22. The coordinating chat picked this item, not the owner, and he can take it out.

## Why
| lake | book (2025-2027) | app, release `r-82fc4a03690c` |
|---|---|---|
| Weaver Lake, Region 2 (`wbk:329177889`) | p.26: "No Fishing from fishing boundary signs at log booms on Weaver Lake downstream to where Sakwi Creek enters Weaver Creek" | the creek is closed from the lake down; the closed end of the lake has no note |
| Kootenay Lake, Main Body, Region 4 (`wbk:-20`) | p.37: "No Fishing from CPR Bridge near Creston downstream 2 km to navigation dolphin" | the river is closed for 0.67 km, to the lake edge; the last 1.33 km is in the lake and has no note |

Both closures are all year.

## Cause
`weaver_lake_and_weaver_creek.r1` and `kootenay_river_lower.r1` are placed on the river only. No record says the closure goes on into
the lake.

## The change
One more closure record for each lake: the whole lake with an `undrawn_part` in the book's words. The river rules stay as they are:
the Kootenay cut at the lake edge is the owner's (cuts.json, 2026-10-26). An undrawn part never walks to tributaries (T10), so no creek
into either lake may move. The card already draws the warning (core `caveats.partClosedOf`), so no app change.
Back up both region files before writing, and diff after (A2).

## Built (2026-12-23)
`weaver_lake_and_weaver_creek.r3` and `kootenay_river_lower.r8`. The Kootenay's stays in the river's row, which prints the sentence, and
names the lake as its water, so the lake's page cites that row. `test_t1661_t1662_t1663_lake_rows.py`.

## Done when
- A test pins the "part of this lake is closed" warning on both lakes, and that both lakes stay open as a whole.
- The binding diff shows only these two lakes. No atlas build is needed.
