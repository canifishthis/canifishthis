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

## Cause, proven on the Mac's live reach run (2026-12-22)
**The rule's own carve-out takes the 630 m away again.** Nothing is missing from the atlas: no new atlas is needed for this.
- The cut is there. `south_atnarko_river__tenas_lake` resolves at 630.47 m, and the river IS cut at it: `360878501:0` (0 to 630 m) is a
  section of its own; the next starts at 2,380 m, above the lake. (The release shows one part because every section has the same answer.)
- The second span selects that section, and with it 11 sections of the Atnarko ABOVE the confluence (27.4 km): its scope is both rivers.
- `tributary_excludes[0]` ("upstream of the South Atnarko confluence" on `gnis:17209`) is there to take those 27.4 km back out, and does.
  But a carve-out also takes everything upstream of its cut (`build.carve_out_walk`), and water joining exactly AT the cut counts as
  upstream. The South Atnarko's mouth is that point, so its 630 m go too. `tributaries.expand` then returns `reach - excluded`.
- So 35 sections resolve, 12 are taken out, 23 are left (`rule_diagnostic`: direct 35, total 1710, added 1687). No diagnostic says that a
  rule's carve-out removed its own named water: that is the silence AGENTS 14 is about.
- The rule had the same spans and the same carve-out on 2026-10-28. T91 checked where the cut lands, not what the rule binds. When it
  first bound nothing here was not looked up.
- **Counted:** 28 rules have carve-outs; this is the only one that loses water of its own reach. The run used the entries of
  `release/1.1.0` at `aa0923413` on the live atlas.

## The change
No other rule is lost this way, so the fix is this rule's data. The river above Tenas Lake (42 km) and the lake keep their own answers.
Tried in memory on the live atlas with `build_reach`, against the live binding (1,710 sections):

| change to `atnarko_bella_coola_rivers.r2` | result |
|---|---|
| second span = `downstream_of` `south_atnarko_river__tenas_lake` on `gnis:29411`, AND `tributary_excludes[0]` removed | **+1 section, the 630 m; nothing else moves** |
| only the span changed | no change: the carve-out still takes it |
| only the carve-out removed | +1,783 sections: closes the upper Atnarko and its creeks, which the book does not close |

Not built, worth adding with it: a diagnostic, or a
check, when a carve-out removes a section its own rule's extents select and the carve-out does not name.

## Built (2026-12-23)
- The second span is now the South Atnarko's own, downstream of Tenas Lake, and the carve-out at the fork is gone: the upper Atnarko
  stays out because the walk never climbs from a small stream into a larger one, so the real side channel around the fork (FWA line
  360224408, not in the atlas today) would not open it either; a test draws that channel. The other three carve-outs stay. The rule's line now ends "downstream of Tenas Lake".
- The cloud found the same cause on its own from the live release, before it saw the Mac's proof above, and built the same change.
- A test over the whole corpus refuses a carve-out that names a cut its own rule's stretch uses.
- `test_t1660_t1664_stop_at_the_lake.py`, with the old carve-out as the mutation. No new cut is needed.

## Done when
- A test pins the South Atnarko closed all year below Tenas Lake and unchanged above it.
- The binding diff shows `360878501:0` added to r2 and nothing else. (No creek joins the 630 m in the trial above.)
