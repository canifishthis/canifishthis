# T1660 — South Atnarko River: closed from Tenas Lake down to the Atnarko

Status: OPEN — the owner said yes on 2026-12-22, not built.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1660 | South Atnarko River: closed from Tenas Lake down to the Atnarko | OPEN | — | find why the stored closure does not land, the fix, the release build (atlas too if the lake cut is missing there), the binding diff, a PR (W69 second review) |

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

## Cause, not proven
The stored rule is right: `atnarko_bella_coola_rivers.r2` has a second span from the confluence to `south_atnarko_river__tenas_lake`,
over both rivers. In the release the South Atnarko is one part from its mouth to its top, with one answer, so there is no cut at the lake
and the span closes nothing there. T91 saw that cut resolve at 630.47 m on 2026-10-28, so something since then lost it. Read the span's
diagnostics on the Mac's reach run first: a rule that names a place and lands nowhere should have said so (AGENTS 14).

## The change
Fix the cause, not this river alone, if other spans over two waters are lost the same way: count them. The river above Tenas Lake (42 km)
and the lake keep their own answers.

## Done when
- A test pins the South Atnarko closed all year below Tenas Lake and unchanged above it.
- The binding diff shows the 630 m, the creeks joining it (the row includes tributaries), and anything else named and explained.
