# T1665 — A closure of a river's upper creeks goes on above the lake at its top

Status: OPEN — the owner said yes on 2026-12-22, not built.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1665 | A closure of a river's upper creeks goes on above the lake at its top | OPEN | — | count the rows it moves, the walk change, the owner's look at the list, the release build, the binding diff, a PR (W69 second review: it changes angler answers) |

Release: next release
Affects: data

Owner 2026-12-22, a tap on his findings page, q-answers-8, "Does such a closure go on above the lake?": **"Yes, closed too"**. The card
quoted his 2026-11-26 words, "climb through everything".
Pulled into the next release's one data build on 2026-12-22 by the coordinating chat, now that he has ruled on it. He can take it out.

## Why
| row | book | the app stops at the lake, so these read open |
|---|---|---|
| Cowichan River, Region 1, p.15 | "No Fishing in tributaries upstream of and including Holt Creek" | the creeks that feed Cowichan Lake: 25 named, 193 km, all year |
| Alouette and North Alouette, Region 2, p.22 and p.25 | "No Fishing upstream of 216th Street (Fifth Ave), May 1-June 30", row marked "Incl. Tribs" | Jacobs, Mayfly and Gwendoline creeks, 15 km |

## Cause
`reach.build.climbs_head_lakes` lets a rule climb the lake at the top only when it covers the whole water. A stretch rule never climbs
(T18 marks that part as proposed; T19 repeats it). Both rows here are stretches with an open top: "upstream of X".

## The change
Let a rule climb the head lake when its stretch runs to the top of the river and it covers tributaries. Not a rule that ends at the lake
("downstream of Y Lake"). Everything else stays: the lake itself is never closed (T1), a stream's own row beats an all-year inherited
closure while a dated one still closes it (T4), printed exceptions keep water out (T19). Amend T18 and T19 with his answer.

## The risk to the data build
The words are general, so it can move rows nobody has listed: every "upstream of X, including tributaries" row, not only closures. He
was asked about closures. Do the reach run and the count FIRST. If anything beyond the two rows moves, show him the list. If that is
not settled when the other fixes are ready, ship them without this one.

## Done when
- A test pins one creek above each lake as closed on its dates, both lakes as open, and a "downstream of the lake" rule as not climbing.
- The binding diff lists every row and water that moved. No atlas build is needed.
