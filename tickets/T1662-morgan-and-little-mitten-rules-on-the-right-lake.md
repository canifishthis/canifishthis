# T1662 — "Morgan" and "Little Mitten" lakes: put the rules on the right lake

Status: OPEN — the owner said yes to both on 2026-12-22, not built.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1662 | "Morgan" and "Little Mitten" lakes: put the rules on the right lake | OPEN | — | the two links and names, the release build, the binding and answers diffs, a PR (W69 second review: curated data) |

Release: next release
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

## Done when
- A test pins each row on its lake by the book's own description, and the old lakes on their regional rules.
- The binding diff shows these four lakes only. No atlas build is needed.
