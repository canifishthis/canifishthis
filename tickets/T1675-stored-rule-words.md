# T1675 — The build's stored rule sentences: sizes, dates, exceptions and shares left out or wrong

Status: IN PROGRESS — built; waits for the review, its PR and the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1675 | Stored rule sentences | IN PROGRESS | — | review, the PR, the data build |

Release: this release
Affects: data

Source: the bug hunt of 2026-12-22 (`isbug.json` on the findings page). Dawson answered yes to each ref below. All of it is
Python that runs in the data build, so nothing changes on a page until the next data build.

| ref | what was wrong | now |
|---|---|---|
| answers-1 | "Release every trout and char" left out the excepted fish the title names | both name them |
| answers-2 | Vedder hatchery rainbow: "50 cm or less" was in no sentence | "Keep up to 4 rainbow trout a day, 50 cm (20 in) or less, hatchery only"; the build refuses a sentence that leaves out a printed size |
| answers-3 | "Keep up to 10 steelhead a licence year" | "10 hatchery steelhead" |
| answers-5 | "Up to 2 lake trout in possession", then "Up to 1 lake trout in possession" | "At most 1 lake trout over 90 cm (35 in) in possession"; the other possession titles say their size too |
| answers-8 | a long heading was cut before its dates | the dates stay: "…, Apr 1–Sep 30" |
| answers-x1 | "No cutthroat trout over 40 cm" where the book prints "40 cm or more" | "40 cm (16 in) or longer" (4 rules) |
| r2-rules-1 | a bull trout with its own limit of 1 ended "So: Keep up to 5 a day here." | "Keep up to 1 a day here, part of the 5 trout and char."; the build checks that number |
| trout-1 | "they don’t use it up" beside "They also count toward Zone A’s 5" (43 waters) | only the second, as RULINGS T17 reads it; the words grammar refuses both together |
| trout-2 | a lake’s own "2 a day" left out the region’s "only 1 over 50 cm" for a big fish kept elsewhere (105 waters) | the line is there; a new build check asks for it where the fish is on the water’s own row. Left out as before: 24 tables of waters with a number of their own for another fish (Kathie, Jewel, Camp, Kootenay main body: the open question on raised totals) and waters in two regions |
| r3-gear-6 | the 2 from streams on the line of Regions 3 and 5 was "every water … lakes and streams alike" | "every stream in Regions 3 and 5"; the other region’s clause is the answer’s `narrow` |
| r3-words-3 | "Covers only the tributary streams, not Lake Revelstoke's Tributaries itself" | "Covers the streams that flow into Lake Revelstoke, not the lake itself" |
| r3-gear-2 | Nilkitkwa Lake listed set lines under "Not allowed" (T1657) | allowed, with the dead fin fish line; every other bait stays banned |
| r3-gear-3 | "Dead fin fish may be used while set lining" on lakes with a bait ban of their own | gone there; kept where the lake’s own row prints it, and for sturgeon (RULINGS G11) |
| r3-gear-5 | Shuswap and Mara lakes: "5 a year" on the lake trout sheet and again on the bull trout sheet | "5 a year, lake trout and Dolly Varden/bull trout together" on both (the app’s one name for that fish); the build checks who shares it |
| r5-mutate-1 | Bella Coola River: "until May 31, then only 1 measuring 25–50 cm" when the whole day becomes 1 | "until May 31, then only 1"; the build check works it out the same way |
| r5-mutate-2 | a combined quota lost its size limit when the region’s smaller number won (no such rule is printed today) | every quota brings its sizes; the build stops when a water’s larger number still speaks beside its region’s smaller one |
| tests-2 | "trout and char 2 a day" beside "rainbow 5 a day, none under 40 cm" read "rainbow, any size" (no such water today) | the r5-mutate-2 fix covers it; it has a test of its own now |
| tests-3 | "Kept 1 … at a lake? Keep 0 more here." (no such water today) | "None more here. Fish from lakes count toward the 4 a day, …", as RULINGS P24 says |

Second review (2026-12-22, one round): no blocker. Fixed from it: a cut heading never loses "except" or a first season before its
dates; the last line’s "part of the 5" is checked. Left: on Kootenay Lake’s Upper West Arm the new line names cutthroat only (the UR5
wording: the fish the limit holds here), though Region 4’s limit is "1 rainbow or cutthroat over 50 cm" together.

r5-mutate-2 was scanned over every stored fish answer of release `r-82fc4a03690c`: no answer changes and the new stop does not
fire. The frozen test page `bc1_501.json` still holds the old Bella Coola words until it is taken again from new data.

Compared over every rule of the ten region files: 35 sentences change, each one listed above.

## Found by the Mac's dry run, 2026-12-26
Qualcho Creek (Regions 5 and 6): the build refused its own reasons for five trout, because Region 5's "2 from streams" was read after
Region 6's "1 from streams, Jul 1-Oct 31", which sets the answer. The one that sets it is read last now
(`decided_steps.A_SETTING_LIMIT_IS_LAST`). The answer, 1 a day, did not change.

## Found on rc.2, 2026-12-28 (r3-gear-3)
The dead fin fish line was still on 25 lakes: `own_ban_covers` read the row from the rule's key, which the build makes a number. It
reads the rule's own `entry` now, and a test uses numbered rules. Needs `deliver` again.

## Owner
- [x] 2026-12-22 — Are these bugs? → yes to each on the findings page (2026-12-22)
- [x] 2026-12-22 — answers-x1 → "Boundary sizes aren't a concern tho" (2026-12-22): done last and only in the words
- [ ] 2026-12-22 — The new sentences are proposals, to see on the page after the data build.
