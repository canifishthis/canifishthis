# T1665 — A closure of a river's upper creeks goes on above the lake at its top

Status: IN PROGRESS — built and in the 1.1.0 data (r-fe932c00c8d0), waits for the data pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1665 | A closure of a river's upper creeks goes on above the lake at its top | IN PROGRESS | fix(T1665) | the 1.1.0 data pull request |

Release: this release
Affects: data

Owner 2026-12-22, a tap on his findings page, q-answers-8, "Does such a closure go on above the lake?": **"Yes, closed too"**. The card
quoted his 2026-11-26 words, "climb through everything".
Pulled into the next release's one data build on 2026-12-22 by the coordinating chat, now that he has ruled on it. He can take it out.

## Why
| row | book | the app stops at the lake, so these read open |
|---|---|---|
| Cowichan River, Region 1, p.15 | "No Fishing in tributaries upstream of and including Holt Creek" | the creeks that feed Cowichan Lake, all year: 1,239 km (counted; the first note said 193 km, 25 named) |
| Alouette and North Alouette, Region 2, p.22 and p.25 | "No Fishing upstream of 216th Street (Fifth Ave), May 1-June 30", row marked "Incl. Tribs" | the creeks above Jacobs Lake: Jacobs, Mayfly and Gwendoline, 15 km. Not those above Alouette Lake: both Alouette closures held them already |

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
The same day, shown every river it moves: "the rules above creeks sound okay too we want it to be consistent rulign and this is the right
move i think. lakes shouldnt block tributaries".

## Built (2026-12-28)
- `reach.build.AN_OPEN_TOPPED_STRETCH_CLIMBS_ITS_HEAD_LAKE`: a rule whose extents are all `whole` or `upstream_of` climbs. Policy 63.
- Test: `test_t1665_upper_creeks.py`, the two curated rows on made-up rivers.
- The book's rows only. Two DFO places print an upper end but are stored as `upstream_of` (Stamp River up to the Great Central Lake
  Dam; Morice River below Morice Lake), so a DFO stretch still stops at the lake.

## Counted (Mac, 2026-12-28, on the live atlas): five rules and one licence gain water, none loses any
| row | gains |
|---|---|
| `cowichan_river.r4`, closed all year | 1,238.9 km: all 1,232 stream pieces above Cowichan Lake |
| `stamp_river.r3`, bait ban | 820.6 km above Great Central Lake |
| the Chilko River's classified licence | 3,593.9 km: all 2,985 streams above Chilko Lake |
| `alouette_river.r2` and `north_alouette_river.r1`, closed May 1 to June 30 | 15.0 km each, above Jacobs Lake |
| `puntledge_river.r6` | 0.8 km, closed all year before too (`r5`) |

- No move: Bulkley, Zymoetz, Hunlen, Quatse, Gold, Toquart, Sustut, Dean, Pine.
- Not compared: 14 lakes the live atlas lacks, and DFO's places (the run stops at a Stave River place, switch on or off).

## How it was counted
Twice on the same atlas, so that only this change shows: once with the switch set to False, once as it is.
`python -m pipeline.atlas.reach.cli --build data/generated/atlas/full --out <folder>`, then
`python -m pipeline.atlas.reach.binding_diff <off> <on> --json <file>`. List each rule and licence that gained water: its row, km,
the named creeks, open or closed before. Check that each creek above Cowichan Lake drains into the lake or into a creek that does.
