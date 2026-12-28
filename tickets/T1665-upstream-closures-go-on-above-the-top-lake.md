# T1665 — A closure of a river's upper creeks goes on above the lake at its top

Status: IN PROGRESS — built 2026-12-28, waits for the count on the Mac.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1665 | A closure of a river's upper creeks goes on above the lake at its top | IN PROGRESS | fix(T1665) | the count on the Mac (below), the owner's look if more than the two rows move, the data build |

Release: this release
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

Owner 2026-12-28, on the creeks that feed Cowichan Lake: "i think yes to this we should do it too".

## Built (2026-12-28)
- `reach.build.AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE`: a rule whose extents are all `whole` or `upstream_of` climbs. Policy 63.
- Test: `test_t1665_upper_creeks.py`, the two curated rows on made-up rivers.
- The book's rows only. Two DFO places print an upper end but are stored as `upstream_of` (Stamp River up to the Great Central Lake
  Dam; Morice River below Morice Lake), so a DFO stretch still stops at the lake.
- For the count: the Alouette also prints an all-year "No Fishing" upstream of the signs near the park (`alouette_river.r1`). Say
  whether the creeks above Alouette Lake are closed all year by it, before and after, or only May 1 to June 30.
- Read from the rows, other rivers that may move: Bulkley, Zymoetz, Hunlen, Quatse, Gold, Toquart, Sustut, Dean (closures);
  Puntledge, Stamp, Pine (gear or bait); Chilko and Zymoetz (licence).

## The count (Mac; the atlas there is now is enough)
Twice on the same atlas, so that only this change shows: once with the switch set to False, once as it is.
`python -m pipeline.atlas.reach.cli --build data/generated/atlas/full --out <folder>`, then
`python -m pipeline.atlas.reach.binding_diff <off> <on> --json <file>`. List each rule and licence that gained water: its row, km,
the named creeks, open or closed before. Check that each creek above Cowichan Lake drains into the lake or into a creek that does.
