# T1240 — Side-channel parts fold into their river, by class (the 17 artefacts of the 23)

Status: IN PROGRESS — both parts owner-answered, built (A, C) and reviewed MERGE; one PR, one gate, POLICY 57 on T1259's 56, from `fix/T1240-snehumption-tributary` (the Goat pin fix, T1177, merged in); left (Claude): before_pr, the PR

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1240 | Side-channel parts fold into their river, by class (the 17 artefacts of the 23) | IN PROGRESS — both parts built and reviewed MERGE; left (Claude): before_pr and one PR | — | before_pr, then the one PR |

Source: the owner's picks of 2026-11-26 (planning chat), verbatim: "yes to all 3 but it begs the question why the side
channel has different regs and is not combined with neighbours if it is not getting differen regs from an area or
something else that could be in the naming?"; the water option "D: simplify the water itself"; late folds: "Hold the
re-cut for all of them"; Snehumption: "The whole creek is a Similkameen tributary". Related: T1149, T1150, T1199.

Of 23 side-channel-only parts, 6 are real and 17 artefacts of how a rule binds. Acceptance: each of the 17 folds or is
listed with its reason; no other answer changes. Severity: medium (3 wrong answers today). Model: Opus.

## Built and measured (lane T1240, 2026-11-28; lane notes: the finish-up chat's `T1240/REPORT.md`)
- **Class 1** (atlas, `border.A_CHANNEL_TAKES_ITS_RIVERS_UNITS`, RULINGS Z15): a loop of a water is in every region and MU
  group every main-line piece it touches is in (a single MU, never cut, is not taken: PROPOSED, see Z15). Cottonwood p1,
  West Road p3, Campbell p6 and Klinaklini p1 fold.
- **Class 2, Strathcona: CLOSED for 0.10.0, nothing built.** Owner, 2026-11-28, in order: "Yes to whole strathcona is
  just boat rule etc so it is a non cutting park"; "Okay A works"; "Or actually B"; "Leave it how it is"; "Add as a future
  ticket to look into on a future release and leave as is". Burman, Bedwell, Rees, Comox, Thelwood p0 stay: T1277.
- **Class 3** (RULINGS T21, E32): Mahood p1's four ditches leave the item; Stirling p1 and Halfway p2's canal piece fold.
- **Class 4** not needed (the braid sweep already carries every cut; Peace: E18). **Class 5**: done in T1246 (#379).
- **Snehumption** (reach, RULINGS T22): a stream FWA draws only to the border joins its parent at its code's place, only
  for the rivers of `waters/border_tributary_calls.json`: the Similkameen. Built general first (build B: 2,002 sections on
  nine rivers); the rest of the border rivers: T1279.
- **Stay separate**: Halfway p2's two pond stubs; Robertson Creek p1 (Great Central water above the dam); MacMillan p2
  (drains to the Kloiya); Skeena p4 (reserve geometry, T1199); the Fraser's 2.5 km spur (a spur is not a loop).
- **Build A** (classes 1 and 3 against main a18c6168b): 40 sections change answers, 1 more metadata only; the 29 loop
  pieces (17.7 km) answer exactly like the river beside them. Opens: Klinaklini 3 loops chinook and coho (Region 5B); 4
  Fraser loops lose the bait ban; the Nechako loop gains Region 6's lines. Closes: the Campbell channel Jul 16-Aug 31;
  Region 5 / 7A tables on 24 loops; the Nechako loop Apr 1-Jun 30 and its steelhead and trout limits; Stirling 3.52 km
  Jul 25-Sep 15; 6 creeks above the Halfway canal (11.33 km) release grayling and whitefish. Owner 08:40: "Yes merge
  that", standing with the corrected list; the first list had four errors (the Nechako's extra closings missing;
  Stirling 3.52 km, not 1.64; Halfway only the 6 creeks; Campbell from Jul 16, not Jul 15). Review: MERGE.
- **Build C** (the Similkameen list against A): the three Similkameen rules each bind +220 -0 (264.4 km of creek); 218
  Region 8 sections open Apr 1-Jun 30 (rainbow and cutthroat release Jul 1-Mar 31, bait ban Apr 1-Oct 31); 2 Region 2
  sections tighten; Snehumption 3 parts -> 2; 0 licensing or DFO moves; no keep without a cap. Review: MERGE.
- Data tests on A: 375 passed, 1 failed: the Goat pin (T1177 E29), right data and a pin off by a rounded metre; its fix
  is merged into this branch.

## Owner

- [x] 2026-11-26 — Strathcona-Westmin: does "Strathcona - Westmin Park" count as the Strathcona Park the rule names? Thelwood's channel is 100% in it, its main line 18%. Default: yes, the rule applies in Westmin.
  ANSWERED 2026-11-27, verbatim: "Yes, treat it as Strathcona Park (Recommended)".
- [x] 2026-11-28 — Strathcona: cut the park, or not? → "Yes to whole strathcona is just boat rule etc so it is a non cutting park" (08:04).
- [x] 2026-11-28 — Non-cutting: give side channels the river's boat rule (A) or leave as today (B)? → "Okay A works", then "Or actually B", then "Leave it how it is" (planning chat, relayed 08:13 and after).
- [x] 2026-11-28 — Strathcona as a whole, Westmin included → "Add as a future ticket to look into on a future release and leave as is" (08:17): nothing in 0.10.0, see T1277.
- [x] 2026-11-28 — Snehumption: his look at every other water the border rule reaches → "b but then have ticket for next
  release to check all other examples" (09:36): the Similkameen only, by a curated list; the rest T1279. (The scoping's
  Moyie burbot prediction was wrong: the Moyie joins the Kootenay in Idaho above the stretch that rule covers.)
