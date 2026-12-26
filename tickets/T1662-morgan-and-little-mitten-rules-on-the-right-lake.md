# T1662 — "Morgan" and "Little Mitten" lakes: put the rules on the right lake

Status: IN PROGRESS — built 2026-12-23, waits for the atlas and data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1662 | "Morgan" and "Little Mitten" lakes: put the rules on the right lake | IN PROGRESS | fix(T1662) | waits for the data build, the diffs and the Mac test; it needs the new atlas |

Release: this release
Affects: data

Owner 2026-12-22, taps on his findings page:
- q-answers-15, "Should the rules move to the lake near Pat Lake?": **"Yes, move them"**.
- q-answers-16, "Should the rules move to the 8.2 ha lake?": **"Yes, move them"**, with the note "Double check it but sure".
Pulled into the next release's one data build on 2026-12-22 by the coordinating chat, now that he has ruled on it. He can take it out.

## Why
| row | book (2025-2027) | rules are on | should be on | app at the right lake today |
|---|---|---|---|---|
| "MORGAN" LAKE, Region 3, p.31 | "Unnamed lake approximately 1.5 km northwest of Pat ("Six Mile") Lake adjacent to Six Mile Hill Road; also called "Highway" Lake" | `wbk:329176402`, 57.7 km south | `wbk:328991062`, 7.6 ha, no name on the map | 5 trout, bait, barbed hooks, ice fishing |
| "LITTLE MITTEN" LAKE, Region 4, p.38 | "approx. 400 m west of Mitten Lake" | `wbk:329220512`, 5.2 ha | `wbk:329220422`, 8.2 ha, named Upper Mitten Lake in the app | the same |

## The double check of Little Mitten (done 2026-12-22): it holds
Read again from the sources, not from the earlier report:
- The Province's [2004 report](https://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=2712) on Little Mitten Lake, code 00753KHOR,
  prints this row's rule: "trout/char daily quota = 1 (none under 50 cm), bait ban, single hook". It gives 7.25 ha.
- The [1997 survey](https://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=436), same code: "known locally and on various maps as
  Little Mitten, Small Mitten and Upper Mitten", "approximately 8.2 ha", its creek flowing into "another small unnamed lake and then
  onwards to Mitten Lake". That small lake is the 5.2 ha one.
- The Province's map shape for 00753KHOR covers 6.57 ha of the 8.2 ha lake and none of the other.
- Against it: only the stocking list, whose code (00764KHOR) is the small lake's. The book's 400 m fits neither better.

## The change
- `book_name_links.json`: "MORGAN" links by the lake, not by the map name (`gnis` 14911); "LITTLE MITTEN" links to `329220422`.
- `matched` of the two rows in region-3 and region-4 follows. Back both files up first and diff after (A2).
- `name_variants.json`: the right lakes carry the book's names; the old ones lose the book's name. `329176402` stays Morgan Lake, its
  official name. The Little Mitten stocking and marker names must be decided with their source, not moved blindly.
- PR 1135 also edits region-3.json: build this after it.

## Built (2026-12-23)
- Both links, both `matched`, and the names. The lake by Pat Lake is Morgan Lake, also Highway Lake. The 8.2 ha lake is Little Mitten Lake,
  and keeps Upper Mitten Lake as a second name.
- The small lake's two other names, from the stocking list and a chart label, moved too. The stocked lakes research read that record
  against the surveys' stocking tables and put it on the 8.2 ha lake. Left behind, they would have shown a second "Little Mitten" with
  the region's looser rules. The small lake now has no name, so no page of its own; its old address leads to the Region 4 page.
- **It needs a new atlas.** A lake with no name has no entry in the atlas's list of waters, so the lake by Pat Lake is not there yet. A
  reach run on the old atlas stops and names it. The first version of this ticket said no atlas was needed.
- `test_t1661_t1662_t1663_lake_rows.py`.

## Done when
- A test pins each row on its lake by the book's own description, and the old lakes on their regional rules.
- The binding diff shows these four lakes only.
