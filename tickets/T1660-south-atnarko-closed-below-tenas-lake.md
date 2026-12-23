# T1660 — South Atnarko River: closed from Tenas Lake down to the Atnarko

Status: IN PROGRESS — cause found and fixed 2026-12-23, waits for the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1660 | South Atnarko River: closed from Tenas Lake down to the Atnarko | IN PROGRESS | fix(T1660) | waits for the data build, the diffs and the Mac test |

Release: this release
Affects: data

Owner 2026-12-22, 16:42 UTC, a tap on his audit review page: **yes** to "Should the South Atnarko be closed all year from Tenas Lake
down to the Atnarko River?" (card `r5-south-atnarko-closure`; its fix line: "Close the 630 metres of the South Atnarko below Tenas Lake
all year."). He added no note.
Pulled into the next release's one data build on 2026-12-22. The coordinating chat picked this item, not the owner, and he can take it out.

## Why
Book p.43: "No Fishing from Tenas Lake to fishing boundary signs near Atnarko Park campsite". Water leaves Tenas Lake by the South
Atnarko, runs about 630 m and joins the Atnarko. The Atnarko from there to the signs is closed. The 630 m reads keep 1 a day, all year
(`gnis:29411`, answer key 827 of release `r-82fc4a03690c`).

## Cause (found 2026-12-23 from the live release; the first reading below was wrong)
The cut at Tenas Lake is there: the live release has it at 630 m, and the river above starts at 2,380 m. The rule's own carve-out took the
630 m away. It said "not the Atnarko above the fork" by naming the fork, and since T111 and T141 a walk that starts at a cut also takes the
water that joins AT that cut, so the South Atnarko went out with the upper Atnarko. Nothing was reported, because the span itself resolved.
Run through the real reach builder on a small copy of the two rivers, the old rule gives exactly what the release has.

First reading, 2026-12-22: the stored rule is right: `atnarko_bella_coola_rivers.r2` has a second span from the confluence to `south_atnarko_river__tenas_lake`,
over both rivers. In the release the South Atnarko is one part from its mouth to its top, with one answer, so there is no cut at the lake
and the span closes nothing there. T91 saw that cut resolve at 630.47 m on 2026-10-28, so something since then lost it. Read the span's
diagnostics on the Mac's reach run first: a rule that names a place and lands nowhere should have said so (AGENTS 14).

## Built (2026-12-23)
- The second span is now the South Atnarko's own, downstream of Tenas Lake, and the carve-out at the fork is gone: the upper Atnarko
  stays out because the walk never climbs from a small stream into a larger one, so the real side channel around the fork (FWA line
  360224408, not in the atlas today) would not open it either; a test draws that channel. The other three carve-outs stay. The rule's line now ends "downstream of Tenas Lake".
- Counted over the whole corpus: this was the only rule whose carve-out names a cut its own stretch uses. A test keeps it so.
- `test_t1660_t1664_stop_at_the_lake.py`, with the old carve-out as the mutation. No new cut is needed.

## The change
Fix the cause, not this river alone, if other spans over two waters are lost the same way: count them. The river above Tenas Lake (42 km)
and the lake keep their own answers.

## Done when
- A test pins the South Atnarko closed all year below Tenas Lake and unchanged above it.
- The binding diff shows the 630 m, the creeks joining it (the row includes tributaries), and anything else named and explained.
