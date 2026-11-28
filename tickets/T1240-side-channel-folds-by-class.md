# T1240 — Side-channel parts fold into their river, by class (the 17 artefacts of the 23)

Status: IN PROGRESS — classes 1 and 3 built and measured (build A), owner said merge; Snehumption ruled to the Similkameen only (09:36); left (Claude): before_pr and the PR once T1259 is on main; Snehumption built (build C matches the review's stop list)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1240 | Side-channel parts fold into their river, by class (the 17 artefacts of the 23) | IN PROGRESS — classes 1 and 3 measured, owner said merge; left (Claude): before_pr, the PR; Snehumption built (C) | — | the second review and before_pr, then the PR; Snehumption (stacked branch) measured in build B for the owner's look |

Source: the owner's picks of 2026-11-26 (planning chat), verbatim: side channels, after the naming round 2: "yes to all
3 but it begs the question why the side channel has different regs and is not combined with neighbours if it is not
getting differen regs from an area or something else that could be in the naming?"; the water option "D: simplify the
water itself" (its parts C and D share: the folds); late folds: "Hold the re-cut for all of them"; Snehumption: first "i
need to see on map for how to handle it", then, after the map, "The whole creek is a Similkameen tributary" (after "Plain \"2 side channels\" (Recommended)" for its label). The notes:
`braids-design` (section 1), `naming-model-design` round 3 (the one agreed table), `water-options`. Related: T1176
(superseded), T1149, T1150, T1172, T1191, T1199.

Of the 23 side-channel-only parts, 6 are real (Gordon, Squamish, Oxbows, Old Kootenay, Theodosia "Drains to Powell
Lake", and Snehumption as the owner's pick) and 17 are artefacts of HOW a rule binds. Every separate part must be able
to say why it is separate; if nothing nameable differs, the split is suspect.

## Work: the fix classes
1. **A channel of a river on a unit line takes both units** (the river is in both, as Campbell River is): Cottonwood p1
   and West Road p3 have no Region 5 rules, and Campbell p6 lacks the MU 1-1..1-6 summer closure. These three give
   WRONG ANSWERS on the shipped release today (Campbell reads open Jul 15-Aug 31). First in line; it is option A's
   whole content.
2. **A park rule bound by overlap** (Strathcona: Burman, Bedwell, Rees, Comox, Thelwood): the cut of T1149; the channels
   fold into their river's part. In the 0.10.0 re-cut, by "Hold the re-cut for all of them" (2026-11-26) and "Yes, treat it
   as Strathcona Park (Recommended)" (2026-11-27); for Strathcona this replaces T1149's "others later" of 2026-11-25.
3. **The tributary walk stops at a canal or lake** (Mahood p1 and three more): a canal piece of a river goes with its
   river (`may_enter`).
4. **A licence or salmon cut placed differently on the braid** (Skeena p4, Klinaklini p1, MacMillan p2; the Peace's Site C
   stretch): the braid sweep carries the river's licence and salmon cuts to its channels. 46 channel groups (47 km) gain
   their river's closure; 29 of them (22 km) under option A. Skeena p4 is closed by the reserve either way.
5. **City streams filed on the wrong river** (Noons p4 refiled as Turner Creek; Seymour): T1150.

Every change gets a per-rule binding diff (AGENTS rule 63) and an answers diff. The water-options question was whether
folds that are not ready when the from-nothing rebuild starts (the Strathcona cut, the canal walk, the braid sweep) ship
later in 0.11.0 or hold the re-cut; his answer was "Hold the re-cut for all of them", so the re-cut waits for these folds.
The data and release chat tells him which one is late, and the loop-removal trial (T1242) is separate.

## Acceptance
Each of the 17 either folds (its water's parts list loses the part) or is listed with the reason it is separate; no
answer changes except the listed ones; the Campbell, Cottonwood and West Road answers are right on the new release.

Severity: medium (3 wrong answers today). Model: Opus. Size: L over the classes. Built by the data and release chat.

## Built (lane T1240, 2026-11-28; unit tests, not yet measured on a build)
Scoped against the live 11-25 build and main's code (lane notes: the finish-up chat's `T1240/PLAN.md`).
- **Class 1** (atlas, `border.A_CHANNEL_TAKES_ITS_RIVERS_UNITS`, RULINGS Z15): a loop of a water (off its main line,
  leaving and rejoining it) is in every region and MU group every main-line piece it touches is in (a single MU, never cut, is not taken: a PROPOSED default, see Z15). Cottonwood p1,
  West Road p3, Campbell p6 fold; so does **Klinaklini p1** (not a braid-sweep miss: its three loops lie in MU 5-12
  beside a main section the 5-6..5-11 group holds, so the 5B DFO place did not reach them).
- **Class 2, Strathcona: CLOSED for 0.10.0, nothing built; everything stays as main reads today.** The clean cut (branch
  `fix/T1240-strathcona-clean-cut`, dropped) stopped at T1199's area-cut gate on Darkis Lake's 184 m outlet (G1). The
  owner, 2026-11-28, in order, verbatim: "Yes to whole strathcona is just boat rule etc so it is a non cutting park";
  "Okay A works"; "Or actually B"; "Leave it how it is"; "Add as a future ticket to look into on a future release and
  leave as is". Measured on the baseline: the park's one rule ("No powered boats ... except Gold, Upper Campbell and
  Buttle lakes") reaches 448.7 km outside the park on 349 straddling sections; option A (channels take the river's park)
  would have added it to 12.16 km of channels (inferred from bundle touches). Burman p0, Bedwell p0, Rees p0, Comox p0 and
  Thelwood p0: **stays for 0.10.0: owner 2026-11-28, see T1277** (the only difference from the river beside each is that
  boat line). Strathcona - Westmin is not added in 0.10.0. T1277 (the planning chat's) carries the channel rule, the five
  parts, Westmin (+32 lakes, 4.71 km of creek), Bowron, Creston and the spur caveat; the lane's measures are in the
  finish-up notes `T1240/STRATHCONA-NONCUT.md` and `T1240/STRATHCONA-noncut-burman.png`.
- **Class 3**: Mahood p1 is four pure ditches a gnis-scoped name variant kept in the item: they leave it (RULINGS E32,
  no answer change). Stirling p1 and Halfway p2's canal piece fold (reach, RULINGS T21, POLICY_VERSION 57).
- **Class 4 as framed is not needed**: the braid sweep already sweeps every curated, gauge, tidal and length cut that
  licensing and DFO extents name. Peace (Site C): no defect (E18).
- **Class 5**: Noons p4 and Seymour p3 left their waters in T1246 (#379).
- **Snehumption** (reach, RULINGS T22, POLICY_VERSION 57, the same bump as class 3: one PR from `fix/T1240-snehumption-tributary`): a stream FWA
  draws only to the border joins its parent at its code's place, ONLY for the rivers of the curated list
  `waters/border_tributary_calls.json` (by FWA code): the Similkameen. Built general first (build B), it reached 2,002
  sections on nine rivers; the owner, 2026-11-28 09:36, shown the map and four options, verbatim: "b but then have ticket
  for next release to check all other examples". B = the Similkameen feeders only (expected 219 sections, 268.7 km:
  Snehumption, Richter, Swartz, Lone Pine and unnamed); the Taku, Stikine, Flathead, Skagit (Ross Lake), Rancheria,
  Swift, Pend d'Oreille and Chilliwack feeders: T1279. Built numbers (build C, c128484b3, against A): the three Similkameen rules each bind +220 -0 sections, the same 220 as
  build B's Similkameen group; 0 licensing records and 0 DFO places moved. 218 Region 8 sections open Apr 1-Jun 30
  (rainbow and cutthroat release only Jul 1-Mar 31, bait ban Apr 1-Oct 31); 2 Region 2 sections on a Castle Creek feeder
  go from 2 hatchery trout a day to release only; Snehumption Creek 3 parts -> 2. Day-by-day size-cap check: 2,204
  looser rows, every one now release only.
- **Stay separate, with the reason**: Halfway p2's two pond stubs (they end in ponds in no water); Robertson Creek p1
  (drains Boot Lagoon into Great Central Lake: Great Central water above the dam); MacMillan p2 (drains to the Kloiya:
  settled, not the Skeena row); Skeena p4 (real reserve geometry: the data chat's T1199 fix); the Fraser's 2.5 km spur
  (a spur is not a loop). Skeena 360216952:1017's missing distance is by design (GOTCHAS).

## Measured: build A (2026-11-28, side build of classes 1 and 3 against the baseline of origin/main a18c6168b)
Release r-8db3c32910b2 against r-5e5e0369ce6d, same section handles: **40 sections change answers, 1 more changes metadata
only** (the Cottonwood main piece's `home_region` gains 7a; nothing the app reads). The 29 loop pieces (17.7 km) take a
region or MU group and answer exactly like the river beside them (same answer key and salmon chain, 29 of 29). Seven
parts fold: Campbell, Cottonwood, West Road, Klinaklini, Mahood, Stirling, Halfway. Second review (independent): MERGE.
- Opens, each as the river beside it: Klinaklini's 3 loops (1.56 km) chinook and coho Jul 1-Mar 31 open, 4/day (Region 5B;
  was Region 5A's "no fishing for salmon"); 4 Fraser loops lose the bait ban (fin fish and roe allowed: the Fraser's Region
  7 exemption); the Nechako loop (0.73 km) gains Region 6's pike 5, inconnu 1, hatchery steelhead 1 lines.
- Closes: the Campbell channel Jul 16-Aug 31 (Jul 15 was already closed by John Hart Lake's tributaries rule); Region 5 /
  7A tables on the Cottonwood, West Road, Fraser and Ahbau loops; the Nechako loop gains no fishing Apr 1-Jun 30
  (`iskut_fraser_closure.r2`), steelhead closed May 15-Jun 15, trout 2 -> 1 a day Jul 1-Oct 31, rainbow 30-50 cm only;
  Stirling's canal piece and one feeder (3.52 km) closed Jul 25-Sep 15; the 6 unnamed creeks above Halfway's canal piece
  (11.33 km) release grayling and whitefish all year (were 2 / 15 a day). The canal climb is main's existing walk (T1146);
  Halfway's own pieces gain the Peace binding with no answer change. Mahood: no answer change.
- Owner, 2026-11-28 08:40, verbatim: "Yes merge that"; it stands with the corrected list (planning chat, 09:06). The first
  list he saw had four errors, corrected here: the Nechako loop's extra closings were missing; Stirling is 3.52 km, not
  1.64; at Halfway only the 6 creeks read differently; the Campbell channel's new closure starts Jul 16, not Jul 15.

## Snehumption (ruled)
"The whole creek is a Similkameen tributary": the side channel folds into the main line, which opens the 17 km main line in spring. Built as a rule: a stream that leaves B.C. and joins a B.C. river downstream of the border is that river's tributary. The other waters the rule touches are listed and shown to him first. Province list entry 42 (the confluence is in the U.S.).

## Owner

- [x] 2026-11-26 — Strathcona-Westmin: does "Strathcona - Westmin Park" count as the Strathcona Park the rule names? Thelwood's channel is 100% in it, its main line 18%. Default: yes, the rule applies in Westmin.
  ANSWERED 2026-11-27, verbatim: "Yes, treat it as Strathcona Park (Recommended)".
- [x] 2026-11-28 — Strathcona: cut the park, or not? → "Yes to whole strathcona is just boat rule etc so it is a non cutting park" (08:04).
- [x] 2026-11-28 — Non-cutting: give side channels the river's boat rule (A) or leave as today (B)? → "Okay A works", then "Or actually B", then "Leave it how it is" (planning chat, relayed 08:13 and after).
- [x] 2026-11-28 — Strathcona as a whole, Westmin included → "Add as a future ticket to look into on a future release and leave as is" (08:17): nothing in 0.10.0, see T1277.
- [x] 2026-11-28 — Snehumption (stacked branch `fix/T1240-snehumption-tributary`, build B): his look at every other water the
  border rule reaches (the Similkameen feeders in Washington that open in spring; the Taku, Stikine, Flathead, Skagit,
  Rancheria, Swift, Pend d'Oreille and Chilliwack feeders) → "b but then have ticket for next release to check all other
  examples" (09:36): the Similkameen only, by a curated list; the rest T1279. (The scoping's Moyie burbot prediction was
  wrong: the Moyie joins the Kootenay in Idaho above the stretch that rule covers.)
