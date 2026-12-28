"""The phase-0 parity oracle: for every golden state, what the Python reference decoder says the app's tap must resolve.

    .venv/bin/python app/tools/regs-recut/taps.py [--release data/release/r-…] [--states app/fixtures/golden/states.json]
    -> app/fixtures/golden/taps.json

Per state: the water's item id (page v36's export ids, by the snapshot's water name), the part index, the date (2026, the
prototype's year), the weekday, then the store's answer: item_ord, akey, the segment starts, the moments, the segment index
(pipeline.deliver.answers.encode.segment_index, inside=False), the cell's five frame ids, and the per-day display frame id
over the leap calendar (1..366) so the TS year strip can be checked frame by frame. Plus a sample of unnamed section handles
(handle -> akey, place, the unnamed name). Read-only; no LLM, no network. The store is the RELEASE's (P20: no regs.sqlite),
put back together by `pipeline.deliver.store.release.province_store` and held to its store_digest when the release
carries one (`store_meta`; older releases: `meta.store.store_digest` is null and `answers_sha256` pairs the oracles).

And `leap`: the Feb 29 cases (owner, P06/D31: Feb 29 READS Feb 28's day, 59, on its OWN real weekday), each tapped as
`encode.tap_key` does (`calendar.reading_day_of` + `calendar_spec.weekday_of`): the Zymoetz below Limonite Creek
(`zymoetz_river.r10`, "Fridays, Saturdays, and Sundays") on Fri 2036-02-29 beside its Thu 2036-02-28, and Tue
2028-02-29 beside Mon 2028-02-28.

PART IDENTITY. A golden state names a part by its index in the PROTOTYPE's water; a release that re-cuts a water's parts
(two parts merge when their rows become the same) moves or removes that index. Every state whose golden part label is
readable (its `sub` minus the kind and section count; not "closed all year", which the prototype merges) is held to the
store's part at that index: same label (a "…"-truncated golden label as a prefix) and same section count. A state that
fails is an ERROR (exit 1) unless it is declared below — never a silent `akey: null` nor a tap on whatever water now has
that index. Declared states are themselves checked, so an entry that no longer describes the store fails too:
- PART_MOVED: the golden part is the store's part `ix` now, unchanged (label and section count equal there).
- PART_GROWN: the golden part is at the same index with the same rows, but its extent took in merged sections (label
  and/or count differ). Tapped and compared (`grown` on the state); the parity excludes only the words of the extent
  (the header's part label and the subtitle). `(ix, why)` (T517, r-d14bdb180f55): the same, at the store's part `ix`
  — river order renumbered the water, and the grown label names no rule-set group `t517_group` could find.
- every water with a PART_MOVED / PART_GROWN / PART_GONE state is listed in taps.json `recut` (item -> reason): its
  list of parts is not the golden's, so the parity excludes the Parts sheet on its states.
- PART_RECOUNTED: the golden part is the store's part `ix` (the same index, or a renumbered one) with the same label
  and rows, but the atlas added or removed sections under it (T67: braid cuts, a ditch leaving its river, moved
  length cuts), so only its section COUNT differs. Tapped and compared whole (`recounted` on the state: the reason and
  the store's count); the parity holds the subtitle to the golden's with the count replaced.
- A "closed all year" golden part has no label, so (T765) it is declared by its two END TOKENS in CLOSED_ENDS and held
  to them wherever it is tapped (moved, grown or not); every closed state not gone or tidal must be declared there,
  and every stale declaration is listed in ONE run.
- PART_TIDAL (T278): a tidal cut (T166/T185/T212: the piece below a stream's tidal boundary leaves every binding, no
  freshwater rules, off the map) took the golden part. `(None, tidal_ix, why)`: the WHOLE golden part is tidal now — the
  store's part `tidal_ix` is unkeyed and unlabelled (the tidal remainder) and no store part has the golden label; written
  to taps.json `tidal` (not `states`), and the parity excludes the state in every block (golden.ts `tidal`).
  `(ix, tidal_ix, why)`: the freshwater remainder of the golden part is the store's part `ix` (its extent words changed,
  its rows did not) — tapped and compared like PART_GROWN (`tidal` on the state). A part only RENUMBERED by a tidal cut
  is PART_MOVED, citing the cut. Each entry cites its cut (the bundle's `tidal` table: section -> split / entry).
- PART_GONE: the golden part's water merged into the store's part `now_in` (or, T67, was split or recounted so
  the page's merged closed list is not the golden's); no store part has the golden label and count. Written to taps.json `gone` (not `states`), and the parity excludes the state with this reason
  (golden.ts `gone`).
"""
import argparse, datetime, json, re, sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO))
from pipeline.deliver.store.release import province_store  # noqa: E402
from pipeline.deliver.answers import encode as E           # noqa: E402
from pipeline.deliver.answers.display.builders import closers_of  # noqa: E402
from pipeline.deliver.calendar import day_of, reading_day_of  # noqa: E402
from pipeline.common.calendar_spec import weekday_of        # noqa: E402

WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
_D0 = datetime.date(2026, 1, 1)
WD_OF_DAY = {day_of(((_D0 + datetime.timedelta(i)).month, (_D0 + datetime.timedelta(i)).day)): WEEKDAYS[(_D0 + datetime.timedelta(i)).weekday()] for i in range(365)}


# (T115, r-941dcc149b17) owner decision AGENTS 54 / tickets/archive/closed-2026.tar.gz:T115-one-region-membership.md: a stream piece straddling a
# region line is its HOME region's only. The four Fraser pieces that carried two regions' rows (and so were parts of their
# own: golden x15p14/15/17/18) now carry their home region's rows and merge with the neighbouring part; the Fraser has 15
# parts (0..14), not 19. Measured old r-b518a2b507fa -> new by part_section: old 0..13 -> same index, 14 -> 4,
# 15 -> 6, 16 -> 14, 17 -> 1, 18 -> 0.
T183 = "T183 (owner 2026-10-24, tickets/T183): a straddling stream piece carries both regions' rules again (reverses T115)"
T115 = "T115 (owner decision AGENTS 54, tickets/archive/closed-2026.tar.gz:T115-one-region-membership.md): a straddling stream piece is its home region's only"
T67 = "T67 (owner 2026-10-24, decisions.md \"braids accepted\"; RULINGS E17, AGENTS 12)"
T220 = "T220 (owner 2026-10-28, FIX \"complete\"): no channel line ends where the water goes on"
# (T278, r-62e2f3a8c81e) the tidal cuts: each takes the piece below its point out of every binding (bundle `tidal`)
FRASER_TIDAL = ("T278 (r-62e2f3a8c81e, tidal cut split:fraser_river__the_cpr_bridge_at_mission, gnis:39325 at 76.51 km): "
                "the Fraser below the CPR Bridge at Mission is tidal (29 sections, store part 16, unkeyed), so the golden "
                "part 'From the mouth up to the CPR Bridge at Mission' (old store part 3) has no freshwater part and the "
                "parts after it are renumbered down by one (4..16 -> 3..15)")
CAMPBELL_TIDAL = ("T278 (r-62e2f3a8c81e, tidal cut split:campbell_river__cement_block_boundary_sign, gnis:39532 at 1.63 km): "
                  "the Campbell from the mouth up to the cement block boundary sign is tidal (5 sections, store part 10, "
                  "unkeyed); the golden two-stretch part (old store part 3, 8 sections) keeps only its Maple Street -> "
                  "power line stretch (store part 5, 3 sections), and John Hart Lake -> Ladore Dam and cement block -> "
                  "Maple Street are renumbered 4 -> 3 and 5 -> 4 (part order follows rule-set ids)")
BRUNETTE_TIDAL = ("T278 (r-62e2f3a8c81e, tidal cut split:brunette_river__burlington_northern_railway_brid, gnis:10070 at "
                  "2.86 km): the Brunette below the Burlington Northern Railway Bridge is tidal (1 section, store part 2, "
                  "unkeyed), so part 0 starts at the bridge, not the mouth (2 sections, same rows)")
SKEENA_TIDAL = ("T278 (r-62e2f3a8c81e, tidal cut split:skeena_river__tidal_boundary, gnis:2936 at 6.4 km): the Skeena below "
                "its tidal boundary is tidal (1 section, store part 9, unkeyed), so part 0 starts at the tidal boundary")
COQUITLAM_TIDAL = ("T278 (r-62e2f3a8c81e, tidal cut split:coquitlam_river__mary_hill_bypass_bridge, gnis:19986 at 0.31 km): "
                   "the Coquitlam from the mouth up to the Mary Hill Bypass Bridge is tidal (1 section, store part 3, "
                   "unkeyed), so the golden mouth part (old store part 2) has no freshwater part and the Mary Hill -> "
                   "Lougheed part is renumbered 3 -> 2")
#: T517 (owner 2026-11-08, "one part per connected adjacent stretch"): a part is a connected run, numbered mouth up; the
#: golden part is its RULE-SET GROUP — the store's parts carrying the golden label, whose sections sum to the golden count.
T517 = ("T517 (owner 2026-11-08): one part per connected run, numbered in river order — the golden part is the rule-set "
        "group of the store's parts with its label (their sections summed), tapped at the group's lowest part")
# (r-8e04e839ea48, d2858cc80) Nitinat Lake (x31p) is a tidal-keyed water again: tapped, its tidal banner as before
T228 = ("T228 (a757756b, owner 2026-10-28): no-access land breaks a water's pieces — the Coquitlam's Lougheed -> lake "
        "outlet stretch (golden part 0, 10 sections) is cut at the Coquitlam Watershed boundary into store parts 0 (1 "
        "section) and 1 (9), so the mouth and Mary Hill parts are renumbered 1 -> 2 and 2 -> 3 (4 parts, not 3)")
#: (0.10.0 re-cut, r-2b369cc1459e) the merged changes that re-cut the parts of golden waters since r-0aec88ed3edb
T1240_Z15 = ("T1240 class 1 (#417, RULINGS Z15, owner 2026-11-28 'Yes merge that'): a loop of a river on a unit line is "
             "in every region and MU group the river beside it is in")
T1199_100 = ("T1199 (#372, owner rule 3 'no piece under 100 m'): the Peace's 10 m open piece between the B.C. border and "
             "the Clayhurst Ecological Reserve boundary (359572348 at 1,531.85 km) is the reserve's now, so the closed "
             "part 1 runs from the border (3 sections) and the parts above it renumber down by one")
T1177_T19 = ("T1177 (#365, RULINGS T19, owner 2026-11-26 'climb through everything … lakes include all'): every inflow of "
             "a rule's lake is its tributary, through every lake above")
_LEN = "the automatic length cuts moved off braid-spanned junctions (owner Q2)"
#: (T1333's full build, r-b2770f72b495) the change that re-cut the Fraser and the West Road at their region lines
T1399 = ("T1399 (#573, owner 2026-12-04 'A. Go, as built'; RULINGS Z17): a stream piece running along a region line "
         "is in both regions, so the cuts where the line met the river are gone and a part at the line ends at the "
         "next cut (a confluence, a side channel)")
_MARY_ANN = ("the Fraser from the Mary Ann Creek confluence up to the Spuzzum Creek confluence runs along the Region 2 / 3 "
             "line: a part of its own in both regions (store part 5, 1 section, 122 rules)")
_GAUGE = "the old perpendicular sweep's gauge cuts are gone"
COLUMBIA_R11 = ('2026-10-27 (owner, decisions.md "needs a split"): columbia_river.r11 \'Speed restriction (10 km/h) from Mud Lake to Columbia Lake\' now binds the Fairmont -> Columbia Lake stretch, so the golden\'s two-stretch part (Kinbasket Lake -> Donald + Fairmont -> Columbia Lake outlet, 3 sections) is two parts: 3 (Fairmont, 2 sections, with the speed limit) and 7 (Kinbasket -> Donald, 1 section)')
T794_BC = ("T794 (owner 2026-11-16 'Go on all', 0e2b483b6, r-54d7abce9bec): the Atnarko's 'No powered boats … from Goat "
           "Creek to the confluence with Talchako River' (atnarko_bella_coola_rivers.r12) ends at the Atnarko's mouth, off "
           "the Bella Coola's side channels, so the golden part (4 side channels joining 55–59.1 km from the mouth; store "
           "part 0 of 2 in r-46e4355a7277, 7 sections) has the mainstem's rows and is in store part 0, 'From the mouth up "
           "to the Talchako River confluence' (47 + 7 = 54 sections): the Bella Coola has one part")
PART_MOVED = {"x15p16_1010": 14,   # (T183) 15; then T278 FRASER_TIDAL: 14
              # (T278) FRASER_TIDAL: the golden part at old store part k (k > 3) is store part k - 1 (x15p9: closed all
              # year, held to the store's part being closed)
              "x15p4_1010": 3, "x15p5_1010": 4, "x15p7_1010": 6, "x15p8_1010": 7,
              # (r-46e4355a7277, 2026-11-16) x15p9 names the part itself: 7, "From the signs 2800 m downstream of Hell's
              # Gate up to Hell's Gate" (closed all year, 1 section, the 211.91 km mark; store part 5 before this release).
              # Two more runs below it (the Hwy 1 bridge at Hope and the Alexandra Bridge are part ends now) moved every
              # index up by two, and the old declared index 8 landed on the NEXT closed part (Hell's Gate -> the signs
              # 6,500 m below Boston Bar): a closed part has no label to check, so nothing objected and the golden page
              # was compared with the wrong stretch (fraser_river r3 / r12 in place of r2 / r11).
              # (T1399, r-b2770f72b495) the Mary Ann -> Spuzzum part (both regions) below it moves it up by one: 7 -> 8
              "x15p9_1010": 8,
              "x15p11_1010": 10, "x15p12_1010": 11, "x15p13_1010": 12,
              # (T278) CAMPBELL_TIDAL renumbers the two parts after the golden part 3
              "x16p4_1010": 3, "x16p5_1010": 4,
              # (T67, then T183) the Skeena's Ecological Reserve is two parts (PART_GONE x19p5: 5 below the Exchamsiks cut,
              # 6 the host channel above it), which renumbers the parts after them
              "x19p6_1010": 7, "x19p7_1010": 8,
              # (T497) three pieces left the Kootenay for the Old Kootenay River Channel, which renumbers its parts
              "x9p6_1010": 5, "x9p4_1010": 3,
              # (T517, r-d14bdb180f55) river order renumbered the Campbell: the golden merged closed part (2 sections:
              # Elk Falls -> John Hart Dam, part 5, and the Strathcona Dam 100 m piece, part 9) is held at part 9, the
              # part the previous re-cut carried it to by label
              "x16p7_1010": 8,   # (0.10.0 re-cut) T1240 folded the side channel, old part 6: 9 -> 8
              # (T228) the Coquitlam's no-access split renumbers the parts after it
              # (T228) x37p1/x37p2 were 1 -> 2 and 2 -> 3; then T278 COQUITLAM_TIDAL: x37p1's part is tidal
              # (PART_TIDAL) and x37p2's is back at its golden index 2
              }
#: why each PART_MOVED state moved, when it is not the water's RECUT_WHY
MOVED_WHY = {**{k: FRASER_TIDAL for k in ("x15p4_1010", "x15p5_1010", "x15p7_1010", "x15p8_1010", "x15p9_1010",
                                          "x15p11_1010", "x15p12_1010", "x15p13_1010")},
             "x15p9_1010": f"{FRASER_TIDAL}; then {T1399}: {_MARY_ANN}, so the parts above it move up by one (7 -> 8)",
             "x16p4_1010": CAMPBELL_TIDAL, "x16p5_1010": CAMPBELL_TIDAL,
             "x16p7_1010": f"{T517}: the Campbell's closed parts are 5 and 9 in river order; then {T1240_Z15}: the "
                           f"side channel joining 16.9 km (old part 6) folds into John Hart Lake -> Ladore Dam, so they "
                           f"are 5 and 8"}
              # (T187) x22p6 (the Peace's Dinosaur Lake part) was back to its golden place and size: part 6, 1 section;
              # (T794, r-54d7abce9bec) it is PART_GONE now (closed with the Dinosaur Lake row)
#: gone states whose water's list of parts is still the golden's (labels and order the Parts sheet draws): not `recut`
GONE_NOT_RECUT: set[str] = set()
#: the reason a water is `recut` (its list of parts is not the golden's), by the state that shows it
RECUT_WHY = {"x22p2_1010": "T67 (owner 2026-10-24): the Peace's braids are cut at Site C, the 1,200 m signs and the "
                           "Halfway, so its parts are renumbered (part order follows rule-set ids)",
             "x19p6_1010": "T67 (owner 2026-10-24) and T183 (owner 2026-10-24: Skeena section 2 starts at the Exchamsiks "
                           "cut): the Ecological Reserve's Exchamsiks host channel above the cut, 360216952:1017, keeps the "
                           "section-2 designation the rest of the Reserve lost, and is a part of its own (8 -> 9 parts)",
             # (T183) the straddling pieces are parts of their own again (T115's merge undone, two regions' rules)
             "x15p16_1010": f"{T183}: the Fraser's straddling pieces are parts of their own again (15 -> 17 parts; the "
                            f"golden has 19); then {FRASER_TIDAL}",
             "x27p0_1010": f"{T183}: the West Road's straddling pieces are parts of their own (3 -> 5 parts)",
             "x18p3_1010": COLUMBIA_R11,
             "x37p1_1010": f"{T228}; then {COQUITLAM_TIDAL}",
             "x16p3_1010": CAMPBELL_TIDAL, "x23p0_1010": BRUNETTE_TIDAL}
#: (T517, r-d14bdb180f55) a grown state whose part river order renumbered: the store index of its rule-set group's lowest
#: part, declared (no --previous-answers in sync.mjs to carry the old index by label)
def _t517_at(ix, group):
    return f"; then {T517} — store part {ix} ({group})"


PART_GROWN = {
    # (T1399, r-b2770f72b495) the Fraser's parts at the Region 2 / 3, 3 / 5 and 5 / 7 lines end at the next cut now;
    # each holds the same rule ids as before (measured against r-cb33c6f1a341), only its extent moved
    "x15p2_1010": (1, f"{T67}: on the Fraser mainstem {_GAUGE} (94,834 / 108,135 / 111,137 / 122,096 / 132,550 / "
                      f"148,097 m) and {_LEN} (93,822 / 116,370 / 135,999 m): 40 -> 36 sections; then (r-0a9930fb8826) "
                      f"27 in the store's part 1; then T691 (owner 2026-11-12 'silent doesn't mean retired', r-adc4e248a163): "
                      f"gauge cuts at 94,833 / 107,496 / 111,136 / 122,095 / 132,550 / 141,142 / 148,096 m replace the "
                      f"length cuts at 93,821 / 116,370 / 135,998 m and three braid lines are cut beside them "
                      f"(355992048:3190, 355992485:996, 355997500:1169): 27 -> 34 sections, same ends, same 99 rules"
                   f"; then {T1399}: {_MARY_ANN}, so this group ends at the Mary Ann Creek confluence: 40 -> 39 "
                   "sections, the same 99 rules" + _t517_at(1, "parts 1, 3 and 4")),
    "x15p6_1010": (21, f"{FRASER_TIDAL}; then {T1399}: the Fraser's Region 3 / 5 part (store parts 19 and 20, both "
                       "regions' 121 rules) runs from the Region 5 boundary up to the Alkali Creek confluence, so this "
                       "Region 5 part starts there: 3 -> 2 sections, the same 97 rules"),
    "x15p1_1010": (23, f"{T220}: braid pieces that close a kept side channel were restored: 35 -> 36 sections"
                       f"; then {T1399}: the Fraser's Region 5 / 7 part (store part 24, both regions' 117 rules) starts "
                       "at the Cottonwood River confluence, so this Region 5 part ends there: 33 -> 32 sections, the same "
                       "93 rules"),
    "x15p0_1010": (25, f"{T183}: a Fraser piece at the Region 5 / 7A line carries both regions' rules and joined part 16 (109 -> 108 sections); then T678 D1 (owner 2026-11-11, r-0a9930fb8826): two ponds on the upper Fraser are the river now (3 -> 1 lakes, 108 -> 112 sections; same rows), and river order numbers it part 19; then the T678 junction fix (owner 2026-11-13, r-adc4e248a163): a corrected junction measure re-cuts one Fraser piece (112 -> 113 sections; same part, same ends, same 1,407.21 km, same rows); then r-46e4355a7277 (2026-11-16): the release has 24 Fraser parts where r-f749475d0962 had 20 — four more stretches in Region 3 between the Thompson confluence and the Bridge River Rapids (parts 12 to 16), where two Region 3 DFO places went from no extent to bound (3:fraser-river:in-that-portion… 3 sections, 3:fraser-river:mainstem-waters… 31; the owner's saves landed 2026-11-15) — so the golden part, unchanged (same label, 113 sections), is part 23, not 19; then {T1240_Z15}: five side-channel loops at the Region 5 / 7A line (blue lines 355993311, 355995175, 355995178, 355996501, 355996805, 6.0 km) are in both regions as the river there is, so they are part 22's ('Where Region 5 and Region 7 meet') now: 113 -> 108 sections (same part 23, same ends, same 93 rules)"
                   f"; then {T1399}: the parts it adds below (Mary Ann -> Spuzzum; the Region 3 / 5 part in two) "
                   "number it part 25 (same 108 sections, same 93 rules)"),
    "x14p0_1010": (3, f"{T220}: braid pieces that close a kept side channel were restored (26 -> 27 sections); then T678 D1 (owner 2026-11-11, r-0a9930fb8826): the Kitimat's pond lake:329233923 is the river now (27 -> 28 sections, no lake; same rows), and river order numbers it part 3"),
    "x13p4_1010": (7, "T322 (owner 2026-10-29 slough calls, folded 2026-11-03): a lake on this water is a slough of its stream now, so the part runs through one lake fewer (35 -> 42 sections; same rows); then T678 D1 (owner 2026-11-11, r-0a9930fb8826): 21 ponds on the Dean are the river now (24 -> 3 lakes, 17 -> 27 sections; same rows)"
                   + _t517_at(7, "parts 7, 8 and 9")
                   + "; then T1242 (#383, ruling E31): two creek-less braid loops beside this stretch (blue lines "
                     "360244427, 327 m, and 360245024, 165 m) are removed from the map build, the river beside them "
                     "kept: 27 -> 25 sections (same part 7, same ends, same 91 rules)"),
    "x5p0_1010": (1, "T322 (owner 2026-10-29 slough calls, folded 2026-11-03): a lake on this water is a slough of its stream now, so the part runs through one lake fewer (9 -> 10 sections; same rows); then T678 D1 (owner 2026-11-11, r-0a9930fb8826): its last pond lake:329123781 is the river now (10 -> 11 sections, no lake; same rows)"
                   + _t517_at(1, "part 1")),
    "x27p0_1010": (1, f"{T183}: the West Road's pieces on the Region 5 / 6 / 7A lines are parts of their own; part 0 is 79 sections"
                   + _t517_at(2, "parts 2 and 5")
                   + f"; then {T1240_Z15}: five side-channel loops at the Region 7A line (blue lines 355995733, "
                     "355997348, 355998577, 355999324, 356000230, 1.7 km) are in Regions 5 and 7A as the river there is, "
                     "so they are part 1's ('From Region 5 boundary up to Region 7A boundary') now: 72 -> 67 sections "
                     "(same part 2, same ends, same 96 rules); the 2 side channels joining 227.4-234.4 km (old part 3) "
                     "fold into the Region 6 boundary part, so the group is parts 2 and 4"
                   f"; then {T1399}: the West Road from its mouth up to the side channel below the Euchiniko River is "
                   "in Regions 5 and 7A (store part 0), so this group starts at that side channel"
                   + _t517_at(1, "parts 1 and 3: 58 + 5 sections, the same 96 rules")),
    "x9p0_1010": (6, "T179 (owner 2026-10-25, decisions.md Koocanusa): the Koocanusa cut moved from the reservoir's outlet "
                 "(356570348:431810, where the hand point stood) to its INLET (490242), so this 1-section piece below "
                 "the lake now ends at the lake's outlet, not the curated 'u/s end' name (label only; same piece, same rows)"
                   + _t517_at(6, "part 6, after the unkeyed piece 5")),
    "x9p1_1010": (7, f"{T67}: the Kootenay's ditch-only line 356365735:0 (1,982.6 m) left the river item (owner Q1, "
                 f"DITCHES_LEAVE_RIVER_ITEMS); 3 length cuts on 356570348 moved: 52 -> 51 sections; then T179 (owner "
                 f"2026-10-25, decisions.md Koocanusa): the authored cut now stands on the reservoir's inlet (490242) and "
                 f"names it, so the part starts at 'the Koocanusa Reservoir upstream end', not 'Lake Koocanusa' (same rows)"
                   + _t517_at(7, "part 7")),
    "x19p1_1010": (5, "T183 (owner 2026-10-24): Skeena section 2 starts at the Exchamsiks confluence, not the Ecological Reserve boundary (61 -> 59 sections; the extent changed, the rows did not)"
                   + _t517_at(3, "parts 3 and 4")
                   + "; then T678 junctions (owner 2026-11-13 'Accept same-piece changes', r-adc4e248a163): the automatic "
                     "length cuts were re-placed on the corrected junctions — a new one at 360887278:77497 inside this "
                     "stretch (59 -> 60 sections; same ends Exchamsiks -> Zymagotitz cut, 115.77 km mark, same rule-set "
                     "group and rows), and the below-Reserve stretch of group 0 (old part 2, 46 sections) is now two runs "
                     "either side of the Reserve (parts 1 and 3, 44 + 2 sections, same key), so this group is store parts 4 and 5"
                     "; then T710 (owner 2026-11-13 'List it where it sits', r-a9914d6b25b7): the Reserve side channel "
                     "(old part 18) is listed after part 3, so this group is store parts 5 and 6 (order only, no binding)"
                     "; then r-46e4355a7277 (2026-11-16): the confluence cut skeena_river__lakelse_river_into_skeena_river "
                     "(the owner's cut answers of 2026-11-15) divides this group's first run at the Lakelse — Exchamsiks "
                     "-> Lakelse, 55 sections to the 108.51 km mark (store part 5, tapped), then Lakelse -> Zymagotitz, 8 "
                     "sections to the same 115.77 km mark (part 6), then part 7 (4 sections) as before: 60 -> 55 + 8, same "
                     "key, same group, same rows; and the group's upper cut is labelled as the owner named it, 'the top of "
                     "Hell's Gate (1.5 km above the Kitsumkalum)' (label only)"),
    "x17p7_1010": (5, "T697 part ends (owner 2026-11-12, RULINGS P55 follow-up 'Yes, read the real boundary', 040b79d16, "
                      "r-adc4e248a163): the Babine's juvenile counting weir cut is aliased onto Nilkitkwa Lake's outlet edge "
                      "and now keeps its own name (bundle.spans.end_token), so the part's top end reads 'the juvenile "
                      "counting weir', not 'the Nilkitkwa Lake outlet' (label only; same piece at the 99.05 km mark, 1 "
                      "section, open, same rule rows; owner 2026-11-13 'Accept same-piece changes')"),
    "x17p2_1010": (7, "T812 (owner 2026-11-16 'split babine lake on the line like our other split lakes', a9475700d, "
                      "r-54d7abce9bec): Babine Lake is two lakes split on the due-south Gullwing Creek line (added_lakes "
                      "wbk:-24 'Babine Lake — Main Body' and wbk:-25 'Babine Lake — East of Gullwing Creek', part_of "
                      "wbk:329026676), so this part's top end is the Main Body's outlet (lake_outlet:wbk:-24, was "
                      "wbk:329026676) and reads 'the Babine Lake — Main Body outlet' (label only; same piece, 110.73 -> "
                      "111.12 km, 1 section, same rows) — store part 7, where river order numbers it (r-46e4355a7277 "
                      "tapped it there by label)"),
    "x9p3_1010": (3, "T497 (owner 2026-11-08, follow connections): three pieces of this stretch are the Old Kootenay "
                     "River Channel's now, which also renumbers the Kootenay's parts: 4 -> 1 sections, same rows (was "
                     "PART_RECOUNTED at 7, carried to store part 3 by label); then T708 (owner 2026-11-13, Kootenay "
                     "'fine if the lower boundary carries its proper name'): the CPR cut is labelled 'CPR Bridge near "
                     "Creston', so the part reads 'From the CPR Bridge near Creston up to …' (label only; same piece, 1 "
                     "section, same rules: kootenay_river_lower r1/r4 bind the same sections, r-a9914d6b25b7 binding diff)"),
    # (0.10.0 re-cut) was PART_RECOUNTED at 0 ("T67: the Peace's braids are cut at Site C, the 1,200 m signs and the
    # Halfway (+5 km), 07FD002's cut moved 959 -> 836 m, and the length cuts on 359572348: 54 -> 56 sections"), tapped by
    # label at store part 1, the group of parts 1 (the 10 m piece) and 3 (56 sections)
    "x22p0_1010": (2, f"{T67}: the Peace's braids are cut at Site C, the 1,200 m signs and the Halfway (+5 km), 07FD002's "
                      f"cut moved 959 -> 836 m, and {_LEN} on 359572348: 54 -> 56 sections; then {T1199_100}: the golden "
                      f"part's first stretch (B.C. border -> Clayhurst, 10 m) is in the closed reserve part, so the part "
                      f"is its second stretch alone, 'From Clayhurst Eco Reserve boundary up to the boundary signs 1200 m "
                      f"downstream of Site C dam' (store part 2, the same 56 sections as r-0aec88ed3edb's part 3, the same "
                      f"106 rules)"),
}
#: (2026-11-09) the store part each PART_GROWN state must land on: (label, section count) as `parts` reads it. Without
#: it, any part whose label differed from the golden's passed.
PART_GROWN_IS: dict = {
    # (T1474, rc.6 r-133751c05352; owner 2026-12-15 "Accept, check on rc") rivers are cut where a unit line meets and leaves
    # them: x15p0 108 -> 118, x9p1 53 -> 64, x19p1 55 -> 60, x22p0 56 -> 57 (same label, more sections, same answers);
    # x15p2 now ends at the Region 2 boundary (37), x27p0 the West Road's Region 5 boundary stretches (67)
    # then #990 (an a or b under 100 m from a boundary runs to it, r-b533cb47afd5): x15p0 118 -> 117, x9p1 64 -> 63
    # (0.10.0 re-cut, r-2b369cc1459e) x15p0 113 -> 108, x27p0 72 -> 67, x27p2 3 -> 1: T1240 class 1 (side-channel loops
    # on a unit line are the two-region part's); x13p4 27 -> 25: T1242 (two creek-less loops removed); x22p0: T1199
    'x15p0_1010': ('In Region 7 · From Region 5 boundary up to the top of the river (through 1 lake)', 117),
    'x14p0_1010': ('From the Hwy 37 bridge up to the top of the river', 28),
    # (T1399, r-b2770f72b495) the parts at the Fraser's and the West Road's region lines end at the next cut
    'x27p0_1010': ('Two stretches: from Region 5 boundary up to Region 5 boundary (through 4 lakes), and from Region 5 boundary up to the top of the river (through 1 lake)', 67),
    'x15p2_1010': ('Upstream of the CPR Bridge at Mission · Two stretches: from the CPR Bridge at Mission up to Landstrom Bar sign zone boundary, and from Landstrom Bar sign zone boundary up to Region 2 boundary', 37),
    'x15p6_1010': ('In Region 5 · From the Alkali Creek confluence up to the Chilcotin River confluence', 2),
    'x15p1_1010': ('In Region 5 · From the Williams Lake River confluence up to the Cottonwood River confluence', 32),
    'x19p1_1010': ("Mainstem only · From the Exchamsiks River confluence up to the top of Hell's Gate (1.5 km above the Kitsumkalum)", 60),
    'x13p4_1010': ('From Anahim Lake up to the top of the river (through 3 lakes)', 25),
    'x22p0_1010': ('Downstream of boundary signs 1,200m downstream of the Site C dam · From Clayhurst Eco Reserve boundary up to the boundary signs 1200 m downstream of Site C dam', 57),
    # (T1012, 0.9.0 atlas) 56 -> 53: three ditch pieces (2300 + 1450 lines) left the Kootenay upper; kootenay_river_upper
    # r1-r7 each lose exactly those 3 (binding diff r-741815c6090d -> r-0aec88ed3edb), nothing else on the part moves
    'x9p1_1010': ('Upstream of Koocanusa Reservoir · From the Koocanusa Reservoir upstream end up to the White River confluence', 63),
    'x9p0_1010': ('From the B.C. border up to the Lake Koocanusa outlet', 1),
    'x5p0_1010': ('Upstream of Josephine Falls / See exceptions · From the Josephine Falls up to the top of the river', 11),
    'x17p7_1010': ('From the fishing boundary signs 100 m upstream of adult fish counting fence up to the juvenile counting weir', 1),
    'x17p2_1010': ('From the Fort Babine Bridge up to the Babine Lake — Main Body outlet', 1),
    'x9p3_1010': ('Downstream of Idaho border · From the CPR Bridge near Creston up to the Old Kootenay River Channel confluence', 1),
}
PART_GONE = {
    "x27p2_1010": (0, f"{T183}: the West Road's side channel above Charleson Creek (Region 5 and 7A) is part 3 now; part 2 is the mouth stretch"
                   + _t517_at(0, "part 0: the mouth stretch")
                   + f"; then {T1240_Z15}: two side-channel loops at the Region 5 line (blue lines 356000423, 563 m, and "
                     "356000425, 309 m) are in Regions 5 and 7A as the river there is, part 1's now: 3 -> 1 sections "
                     "(same part 0, same ends, same 99 rules)"
                      f"; then {T1399}: the West Road from its mouth runs along the Region 5 / 7A line, so the mouth "
                      "stretch carries both regions' rules (99 -> 117) and is in store part 0, 'From the mouth up to the "
                      "side channel below Euchiniko River' (20 sections), with the stretch above it"),
    "x37p0_1010": (0, T228),
    "x9p2_1010": (2, f"{T220}: restored braid pieces joined the Kootenay's closed parts: the page's merged 'closed all "
                     f"year' list is 19 sections (part 2: 18, part 7: 1), not the golden's 16"),
    "x13p2_1010": (3, f"{T220}: restored braid pieces renumbered the Dean; the golden closed part (the page's merged "
                      f"'closed all year', 4 sections) is store parts 3 and 6 now, part 2 is the open 0.5-3.5 km stretch"),
    "x18p3_1010": (3, COLUMBIA_R11),
    "x22p6_1010": (8, "T794 (owner 2026-11-16 'Go on all', 673e0df2a, r-54d7abce9bec): the Dinosaur Lake row's 'No Fishing "
                      "from W.A.C. Bennett Dam to 100 m south of Gething Creek' (p.65) binds the Peace below the dam as the "
                      "new rule dinosaur_lake.r1b (between peace_river__dinosaur_lake and peace_river__williston_lake_zone_b), "
                      "so the golden part (open, the zone's rows only) is store part 9 closed all year, labelled 'Reservoir "
                      "Downstream of W.A.C. Bennett Dam · From Dinosaur Lake up to the Williston Lake — Zone B outlet': same "
                      "piece (1706.11 -> 1706.74 km, 1 section), its rows are not the golden's; then " + T1199_100
                      + " (9 -> 8; the same piece, the same 105 rules)"),
    # (0.10.0 re-cut, r-2b369cc1459e) two Campbell parts the release re-cut
    "x16p2_1010": (6, f"{T1240_Z15}: the side channel joining 16.9 km from the mouth (blue line 354088287, 331 m; old "
                      f"store part 6) is in MU 1-10 and 1-6 as the Campbell beside it, so it takes the river's rows and "
                      f"is in part 6, 'From John Hart Lake up to the Ladore Dam' (1 -> 2 sections): it gains Region 1's "
                      f"summer stream closure (closed Jul 16-Aug 31, listed in T1240's opens/closes) and, by {T1177_T19}, "
                      f"John Hart Lake's tributaries' r1 (No Fishing Apr 15-July 15, as its r2 already closed it); its "
                      f"rows are not the golden's"),
    "x16p1_1010": (10, f"{T1177_T19} (RULINGS T19: 'John Hart Lake's Apr 15-July 15 and (Lower) Campbell Lake's Feb 1-July "
                       f"15 closures climb into Buttle and Upper Campbell lakes' creeks'): the Campbell above Upper Campbell "
                       f"Lake (golden part, 2 sections, the zone's rows only; old store part 11) is John Hart Lake's and "
                       f"(Lower) Campbell Lake's tributary now, and above Buttle Lake also Buttle Lake's (fly fishing "
                       f"only), so it is two parts with rows that are not the golden's: 10 'From Upper Campbell Lake up "
                       f"to the Buttle Lake outlet' (1 section) and 11 'From Buttle Lake up to the top of the river' (1)"),
    "bc1_501": (0, T794_BC), "bc1_1010": (0, T794_BC),
    "x27p1_1010": (0, f"{T183}: the West Road's Region 6 stretch below Carnlick Creek shares its rules with part 0 now"),
    "x15p17_1010": (15, f"{T183}: the golden part (356364114:674465, Region 5 and Region 7A) shares its rules with 699253 and is in part 16 (T278: 15) now"),
    "x15p18_1010": (15, f"{T183}: the golden part (356364114:699253, Region 5 and Region 7A) shares its rules with 674465 and is in part 16 (T278: 15) now"),
    "x15p15_1010": (13, f"{T183}: the golden part (356364114:434930, Region 3 and Region 5) has the same rules as 418405 and is in part 14 (T278: 13) now"),
    # not PART_GROWN: the rows differ too. The prototype's two-region page on 418405 drew Region 3's zone and r5's Fraser
    # rows r2-r4; T183 binds Region 5's zone rules (p.42) and r5 r1 / r6 there as well (tickets/T183 "so 14, not 12")
    "x15p14_1010": (13, f"{T183}: the golden part (356364114:418405, Region 3 and Region 5) is in part 14 (T278: 13) with :434930, "
                        f"which also carries Region 5's zone rules and the Region 5 Fraser rows r1 and r6 the prototype's "
                        f"page did not draw, so its rows are not the golden's"),
    # (T67, r-0ed3c2b2a0a7) two closed states whose golden page counts sections the release re-cut: the app's merged
    # "Closed all year on N stretches (M sections)" list is the store's, the golden's is the prototype's
    "x19p5_1010": (5, "T67 (owner 2026-10-24): the Exchamsiks cut split the Skeena's Ecological Reserve part, and T183 "
                      "(owner 2026-10-24) started Skeena section 2 at the cut — below it, 6 sections (the side channel "
                      "piece 360216962:96 among them) in part 5; above it, the Exchamsiks host channel 360216952:1017, "
                      "still section 2, in part 6; both closed all year, so the page merges two closed parts where the "
                      "golden had one"),
    "x22p2_1010": (3, "T67 (owner 2026-10-24): the Peace's closed parts hold 7 sections, not 5 — the Site C closure took "
                      "the braid pieces 359013560:165 and (T187) 359005110:3454 — and the first is renumbered 2 -> 3 "
                      "(part order follows rule-set ids)"),
}
# (T67, r-0ed3c2b2a0a7: braids cut at build, ditch-only lines leave their river, length cuts skip braid-spanned
# junctions, the old perpendicular gauge sweep removed). Measured against r-bb4331929428 by section id (registry of
# atlas full.prev vs the bundle of atlas full): every part below keeps its label and rows; only its section count moved.
# {state: (store part_ix, why)} — the golden part is the store's part `ix`, same label, another section count
PART_RECOUNTED = {
    "x9p5_1010": (4, "T497 renumbered (index 5 -> 4); before that T322 (owner 2026-10-29 slough calls, folded 2026-11-03): sloughs on the upper Kootenay are part of "
                     "its stream now, so the part has more sections under the same label and rows: 16 -> 18 sections"),
    "cow0_1010": (0, "T185 (owner marks 2026-10-27): the new Sandy Pool white-triangle sign cut (DFO "
                     "'from 66 Mile Trestle downstream to the sign') lies inside this stretch: 10 -> 11 sections"),
    "x21p2_1010": (2, "T179 (owner 2026-10-24, one cut-placement pass): gauge 08NK030 stood 232 m from the curated Elko "
                      "Dam cut and now joins it (gauge an alias), so the piece between is gone: 3 -> 2 sections"),
    "x17p1_1010": (1, "T179 (owner 2026-10-24, one cut-placement pass): gauge 08EC001 stood 88 m from the curated Fort "
                      "Babine Bridge cut and now joins it (gauge an alias), so the sliver between is gone: 2 -> 1 sections"),
    "x13p3_1010": (2, f"{T67}: the Dean's side channel 360227736 is cut at the 0.5 km sign (421 m): 2 -> 3 sections; "
                      f"then {T220}: restored braid pieces, 4 sections, renumbered 3 -> 2 (part order follows rule-set ids)"),
    "bc0_501": (0, f"{T220}: braid pieces that close a kept side channel were restored: 44 -> 47 sections; then "
                   f"{T794_BC}: 47 -> 54 sections"),
    "bc0_1010": (0, f"{T220}: braid pieces that close a kept side channel were restored: 44 -> 47 sections; then "
                   f"{T794_BC}: 47 -> 54 sections"),
    "x13p1_1010": (1, f"{T220}: braid pieces that close a kept side channel were restored: 14 -> 15 sections"),
    "x21p1_1010": (1, f"{T220}: braid pieces that close a kept side channel were restored: 36 -> 37 sections"),
    "chw1_1010": (1, f"{T220}: a braid piece that closes a kept side channel was restored to the Vedder: 9 -> 10 sections"),
    "x18p0_1010": (0, f"{T67}: on the Columbia (356570372) {_LEN}: 4 cuts -> 5, 132 -> 133 sections"),
    "x19p3_1010": (3, f"{T67}: the Cedarvale cut takes the braid 360243437 (1,069 m): 51 -> 52 sections"),
    "x20p2_1010": (2, f"{T67}: the Thompson's side channel 355995300 is cut at the boundary signs (187 m): 7 -> 8 sections"),
    "x22p1_1010": (1, f"{T67}: the Peace braids 359005110 / 359013560 cut at Site C dam, and {_LEN}: 29 -> 30 sections"),
    "x22p3_1010": (4, f"{T67}: the Halfway braid 359012853 is cut at 3,358 m: 6 -> 7 sections; renumbered 3 -> 4 "
                      f"(part order follows rule-set ids)"),
    # (0.10.0 re-cut) x22p0 is PART_GROWN now: T1199 took its first stretch (the 10 m piece below Clayhurst)
}
# (T278) {state: (store part_ix of the freshwater remainder, or None when the whole golden part is tidal; the store's
# tidal part; why — the cut)}
PART_TIDAL = {
    "x15p3_1010": (None, 16, f"{FRASER_TIDAL} (before: {T67}: {_GAUGE} on the Fraser's side channels 355992485 and "
                             f"355994872, and 08MH028's cut moved 578 -> 545 m: 30 -> 29 sections)"),
    "x37p1_1010": (None, 3, f"{COQUITLAM_TIDAL} (before: {T228})"),
    "x16p3_1010": (2, 0, f"{CAMPBELL_TIDAL} (before: T185, owner marks 2026-10-27: the Quinsam River confluence cut lies "
                          f"inside the Maple Street stretch, 7 -> 8 sections); then {T517} — the tidal piece is part 0 "
                          f"(mouth first), the Maple Street -> power line group is parts 2 and 3 (2 + 1 sections), tapped "
                          f"at part 2"),
    # (T517, r-d14bdb180f55) river order numbers the tidal piece first: the remainder's group is parts 1 and 3
    "x23p0_1010": (1, 0, f"{BRUNETTE_TIDAL}; then {T517} — the tidal piece is part 0 (mouth first), the remainder's "
                         f"group is parts 1 and 3 (1 + 1 sections), tapped at part 1"),
    # (T517, r-d14bdb180f55) was PART_GROWN at index 0: river order numbers the Skeena's tidal piece first (part 0), so
    # the golden part's freshwater remainder is its rule-set group's lowest part, 2 (parts 2, 5, 6: 46 + 7 + 3 sections)
    # (T678 junctions, r-adc4e248a163) the group's lowest part is 1: see the reason's last clause
    "x19p0_1010": (1, 0, f"{T67}: the Exchamsiks confluence cut runs straight across and {_LEN}; then T183 (owner "
                         f"2026-10-24): the mainstem from the Ecological Reserve up to the Exchamsiks left section 2 and "
                         f"joined this part (3 stretches, 44 -> 48 sections); then {SKEENA_TIDAL}; then {T517} — the "
                         f"tidal piece below the tidal boundary is part 0 (mouth first), the remainder's group is parts "
                         f"2, 5 and 6 (56 sections), tapped at part 2; then T678 junctions (c24844fab cause A, one "
                         f"junction per water and river; owner 2026-11-13 'Accept same-piece changes', r-adc4e248a163): "
                         f"the side channel 360216962 no longer joins the mainstem from every piece (the old atlas had "
                         f"360216962:3840 -> 360887278:44465 across the Ecological Reserve), so old part 2 (46 sections) is "
                         f"two runs either side of the Reserve, parts 1 (44) and 3 (2), same key; the Reserve (superior_"
                         f"closures.r3, 3,792 sections) is unchanged and moves 1 -> 2; tapped at part 1"),
}
_SUB = re.compile(r"^(.*?) · (\d+) sections?(?: · (.*))?$")


def grown_why(sid):
    """The reason of a PART_GROWN state (its value, or the reason of an `(ix, why)` one)."""
    v = PART_GROWN[sid]
    return v[1] if isinstance(v, tuple) else v


MAINSTEM = "Mainstem only · "

# --- the 1.1.0 re-cut (T1493, r-fe932c00c8d0; each part compared with r-82fc4a03690c by its two end tokens and its section ids) ---
_NAMED = "T1755 (r-fe932c00c8d0): its end is named in full words (label only: same two ends, same sections)"
_POND = "T1659 (r-fe932c00c8d0): %s on this stretch is the river now (same two ends)"
_CRESTON = ("T1656 (r-fe932c00c8d0): the Kootenay is cut at the Creston Valley Wildlife Management Area's edge, so this part %s "
            "there and not at the Old Kootenay River Channel confluence")
#: {state: (store part, (its label, its sections), why)}: the golden part grown or re-worded, tapped at that part
RECUT_110 = {
    "x5p0_1010": (1, ("Upstream of Josephine Falls / See exceptions · From the Josephine Falls up to the top of the river", 12),
                  _POND % "the pond lake:329123676" + ", 11 -> 12 sections"),
    "x9p3_1010": (3, ("Downstream of Idaho border · From the CPR Bridge near Creston up to Creston Valley Wildlife Management Area boundary", 1),
                  _CRESTON % "ends"),
    "x9p8_1010": (4, ("Downstream of Idaho border · From Creston Valley Wildlife Management Area boundary up to the Idaho border", 2),
                  _CRESTON % "starts"),
    "x9p1_1010": (7, ("Upstream of Koocanusa Reservoir · From the upstream end of Koocanusa Reservoir up to the White River confluence", 63), _NAMED),
    "x13p5_1010": (0, ("From the mouth up to the signs about 100 m downstream of the canyon", 1), _NAMED),
    "x13p3_1010": (2, ("From the signs about 500 m upstream of the canyon up to the signs about 3.5 km upstream of the canyon", 4), _NAMED),
    "x13p1_1010": (3, ("From the signs about 3.5 km upstream of the canyon up to the Crag Creek confluence", 15), _NAMED),
    "x14p0_1010": (3, ("From the Hwy 37 bridge up to the top of the river", 29), _POND % "the pond lake:329234519" + ", 28 -> 29 sections"),
    "x15p5_1010": (10, ("In Region 3 · From the fishing boundary signs 6500 m downstream of Boston Bar up to the CNR bridge about 1 km below "
                        "the Thompson River", 4), _NAMED),
    "x15p11_1010": (11, ("In Region 3 · From the CNR bridge about 1 km below the Thompson River up to the Thompson River confluence", 2), _NAMED),
    "x15p1_1010": (23, ("In Region 5 · From the Williams Lake River confluence up to the Cottonwood River confluence", 29),
                   "r-fe932c00c8d0: the side channel 355995847 (two pieces) and its pond lake:329101166 are a run of their own, store part "
                   "25, with the same rules: 32 -> 29 + 3 sections"),
    "x15p0_1010": (26, ("In Region 7 · From Region 5 boundary up to the top of the river (through 1 lake)", 118),
                   _POND % "the pond lake:329385045" + ", 117 -> 118 sections; the side channel 355995847, listed below it, moves it from part 25 to 26"),
    "x16p8_1010": (4, ("From the power line about 200 m upstream of the Quinsam River up to the John Hart Dam power station", 1),
                   "T1179 (RULINGS E46, 27053a47d): the Campbell is closed below Elk Falls, from the power station up to the falls, so this open "
                   "part ends at the power station; T1755 words the power line in full"),
    "x18p4_1010": (2, ("From the CPR Bridge, Robson up to the line from the old Robson Ferry landing to the sign on the south bank", 2), _NAMED),
    "x18p5_1010": (3, ("From the line from the old Robson Ferry landing to the sign on the south bank up to the Keenleyside Dam", 1), _NAMED),
    "x18p0_1010": (7, ("From the Donald up to the Mud Lake (through 1 lake)", 130),
                   "T1803 (owner 2026-12-23 'Yes, start it at Mud Lake'): the 10 km/h limit starts at Mud Lake, so the part above it (store part "
                   "9) is its own; T1722: a side channel inside the Columbia National Wildlife Area is store part 8, closed; T1659: three "
                   "ponds are the river: 127 -> 130 sections"),
    "x19p1_1010": (5, ("Mainstem only · From the Exchamsiks River confluence up to the top of Hell's Gate", 63),
                   _POND % "three ponds (lake:329350379, 329350986, 329351058)" + ", 60 -> 63 sections; T1806: the cut's label is shorter"),
    "x22p0_1010": (2, ("Downstream of boundary signs 1,200m downstream of the Site C dam · From Clayhurst Eco Reserve boundary up to the "
                       "boundary signs 1200 m downstream of Site C dam", 59), _POND % "two ponds (lake:329329420, 329329975)" + ", 57 -> 59 sections"),
}
for _sid, (_ix, _is, _why) in RECUT_110.items():
    _was = PART_GROWN.get(_sid) or PART_RECOUNTED.pop(_sid, None) or (MOVED_WHY.get(_sid) if PART_MOVED.pop(_sid, None) is not None else None)
    _was = _was[1] if isinstance(_was, tuple) else _was
    PART_GROWN[_sid], PART_GROWN_IS[_sid] = (_ix, f"{_was}; then {_why}" if _was else _why), _is
# T1800 (245166c14): Strathcona Dam's 100 m starts at the gates, where Upper Campbell Lake ends, so no river lies between them
PART_GONE["x16p0_1010"] = (9, "T1800 (245166c14): Strathcona Dam stands where Upper Campbell Lake ends, so the golden part between the dam and "
                              "the lake's outlet is no river now; the closed 100 m below the gates is store part 9")
PART_MOVED["x16p7_1010"] = 9
MOVED_WHY["x16p7_1010"] += ("; then T1179 (RULINGS E46): the closure below Elk Falls adds the open part from the falls to John Hart Lake, so they "
                            "are 5 and 9")



def golden_part(st):
    """(label or None, section count) of the golden state's part, from its `sub`."""
    m = _SUB.match(st["sub"])
    if not m:
        raise SystemExit(f"taps: golden sub {st['sub']!r} is not 'kind · N sections[ · label]'")
    return m.group(3), int(m.group(2))


def same_part(golden, store):
    """Is the store's part (label, sections) the golden part? None when the golden label cannot tell (no label, or the
    prototype's merged 'closed all year')."""
    lab, n = golden
    if lab is None or lab == "closed all year":
        return None
    slab, sn = store
    # (T973 / owner 2026-11-20 12:54) a mainstem-only part's label gained the "Mainstem only · " scope prefix (Skeena
    # sections 2 and 4); the part, its sections and its rows are the same
    if slab is not None and slab.startswith(MAINSTEM) and not lab.startswith(MAINSTEM):
        slab = slab[len(MAINSTEM):]
    return sn == n and (slab is not None and (slab.startswith(lab[:-1]) if lab.endswith("…") else slab == lab))


def t517_group(golden, parts):
    """The lowest store part of the golden part's rule-set group (T517): the store parts carrying the golden label (its
    full words: what the group is) — or None when no store part has it. Their summed sections may differ from the
    golden's where an older declared recount (braid pieces, cut moves) already said so."""
    lab, n = golden
    if lab is None or lab == "closed all year":
        return None
    hit = sorted(ix for ix, (sl, _) in parts.items() if same_part((lab, parts[ix][1]), (sl, parts[ix][1])))
    return hit[0] if hit else None


#: (T765) a golden part that is closed all year has no label to compare, so it is declared by what it IS: the two end
#: tokens (`part.lo_s` / `part.hi_s`) of the store part it is. A release that adds part ends moves the index; the ends
#: do not move, so a wrong landing is an error that names the state, the declared ends and what the store holds there.
CLOSED_ENDS = {
    "chw0_1010": ("chilliwack_vedder_rivers__boundary_signs_below_slesse_creek", "area:CHILLIWACK RIVER ECOLOGICAL RESERVE"),
    "x15p9_1010": ("fraser_river__signs_2800_m_downstream_of_hell_s_gate", "fraser_river__hell_s_gate"),
    "x16p7_1010": ("campbell_river__strathcona_dam_100_m_downstream", "campbell_river__strathcona_dam"),
    "x17p5_1010": ("babine_river__signs_80_m_downstream_of_adult_fish_counting_fence", "babine_river__adult_counting_fence"),
}


def closed_state(st):
    """Is the golden state's part a closed-all-year one (no label)? Its `sub` is 'kind · N sections · closed all year'."""
    return golden_part(st)[0] == "closed all year"


def ends_problem(sid, ix, ends_at, declared=CLOSED_ENDS):
    """(T765) None when the store part `ix` has the declared ends of closed state `sid`, else the sentence naming the
    state, the declared index, the declared ends and what the store holds there. `ends_at` is {part_ix: (lo, hi)}."""
    want = declared.get(sid)
    if want is None:
        return f"{sid}: a closed golden part with no declared ends — add it to CLOSED_ENDS (store part {ix} holds {ends_at.get(ix)})"
    got = ends_at.get(ix)
    if tuple(got or ()) != tuple(want):
        found = sorted(i for i, e in ends_at.items() if tuple(e) == tuple(want))
        return (f"{sid}: declared store part {ix} should have ends {want} but holds {got}"
                + (f"; those ends are store part {found}" if found else "; no store part has those ends"))
    return None


def resolve_all(states, resolve_one, ends_of):
    """(T765) Resolve every state, collecting EVERY stale declaration (one run names them all, not the first).
    `resolve_one(sid, st)` -> (ix, gone) or raises SystemExit; `ends_of(sid, st)` -> {part_ix: (lo, hi)} or None for a
    state with no store water. Returns ({sid: (ix, gone)}, [problems]); a closed state that is tapped is held to its ends."""
    done, problems = {}, []
    for sid, st in states.items():
        try:
            ix, gone = resolve_one(sid, st)
        except SystemExit as e:
            problems.append(str(e))
            continue
        ends = ends_of(sid, st)
        if gone is None and ends is not None and closed_state(st):
            bad = ends_problem(sid, ix, ends)
            if bad:
                problems.append(f"taps: {bad}")
                continue
        done[sid] = (ix, gone)
    return done, problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--release", default=None, help="the release folder whose regs store to read (default: data/release/LATEST)")
    ap.add_argument("--states", default=str(REPO / "app/fixtures/golden/states.json"))
    ap.add_argument("--page", default=str(REPO / "app/fixtures/reference/page_v36.html"))
    ap.add_argument("--out", default=str(REPO / "app/fixtures/golden/taps.json"))
    ap.add_argument("--unnamed", type=int, default=20)
    ap.add_argument("--previous-answers", default=None,
                    help="(T517) the answers file of the release the declarations were written against: a declared "
                         "part index is carried to the store part of the same rule-set group (its label)")
    a = ap.parse_args()

    html = Path(a.page).read_text()
    D = json.loads(re.search(r'<script[^>]*id="data"[^>]*>([\s\S]*?)</script>', html).group(1))
    by_name = {w["name"]: w["id"] for w in D["waters"]}
    G = json.loads(Path(a.states).read_text())
    s = province_store(Path(a.release) if a.release else None)   # the release IS the store (P20: no regs.sqlite)
    c = s.con
    meta = dict(c.execute("select k, v from meta").fetchall())
    M = s.static("answers.moments")
    ord_of = {}
    for o, sid in c.execute("select item_ord, item_id from item"):
        ord_of[s.s(sid)] = o

    prev = json.loads(Path(a.previous_answers).read_text())["sections"]["display"]["waters"] \
        if a.previous_answers else {}

    def remap(item, ix):
        """(T517) a declared part index of the previous release -> the store part of its rule-set group (same label)."""
        old = (prev.get(item) or {}).get("parts") or []
        if ix is None or ix >= len(old) or old[ix] is None:
            return ix
        hit = sorted(i for i, (lab, _) in store_parts(item).items() if lab == old[ix]["label"])
        return hit[0] if hit else ix

    def store_parts(item):
        return {ix: (s.s(l) if l is not None else None, n) for ix, l, n in
                c.execute("select part_ix, label_s, sections from part where item_ord=?", (ord_of[item],))}

    t517: dict = {}

    def resolve(sid, st, item, part_ix):
        """-> (part_ix to tap, None) or (None, gone record); raises SystemExit on an undeclared mismatch. (T517) A
        state the release's river-order runs moved is resolved by `t517_group` first, and listed `recut`."""
        if item not in ord_of:
            return part_ix, None
        parts, g = store_parts(item), golden_part(st)
        closed = dict(c.execute("select part_ix, closed_all_year from part where item_ord=?", (ord_of[item],)))
        # a state declared GONE stays gone: its label may still name another group (the Skeena Reserve's remainder)
        gix = None if sid in PART_GONE else t517_group(g, parts)
        if gix is None and sid not in PART_GONE and g[0] == "closed all year" and closed.get(part_ix) != 1:
            # (T517) a closed state has no label: the river-order renumbering moved its closed part — the previous
            # release's part at that index, carried by its label (`remap`); else the store's closed part of the golden
            # size, else its lowest closed part
            r = remap(item, PART_MOVED.get(sid, part_ix))         # a declared move names the previous release's index
            shut = sorted(ix for ix, v in closed.items() if v == 1)
            same = [ix for ix in shut if parts[ix][1] == g[1]]
            gix = r if closed.get(r) == 1 else (same or shut or [None])[0]
        if gix is not None:
            # (T517) the store's rule-set group holds the golden part: tapped there, whatever older declaration the
            # state carries (they described the release's parts before river order); listed `recut` where it moved
            if gix != part_ix or parts[gix][1] != g[1]:
                t517[sid] = gix
            return gix, None
        closed = dict(c.execute("select part_ix, closed_all_year from part where item_ord=?", (ord_of[item],)))
        if sid in PART_TIDAL:
            ix, tix, why = PART_TIDAL[sid]
            ix = remap(item, ix)
            akeys = dict(c.execute("select part_ix, akey from part where item_ord=?", (ord_of[item],)))
            # (T517) river order numbers the tidal piece (unkeyed, unlabelled) and its freshwater remainder anew
            bare = [i for i, p in parts.items() if akeys.get(i) is None and p[0] is None]
            if len(bare) == 1 and bare[0] != tix:
                tix, t517[sid] = bare[0], bare[0]
            hit = [i for i, p in parts.items() if same_part(g, p)]
            if tix not in parts or akeys.get(tix) is not None or parts[tix][0] is not None or hit:
                raise SystemExit(f"taps: PART_TIDAL {sid} does not describe the store: tidal part {tix} {parts.get(tix)} "
                                 f"akey {akeys.get(tix)}, golden {g} is store part {hit}")
            if ix is None:
                return None, {"item": item, "partIx": part_ix, "tidalPartIx": tix, "reason": why}
            if akeys.get(ix) is None:
                raise SystemExit(f"taps: PART_TIDAL {sid}: the freshwater remainder {ix} {parts.get(ix)} has no key")
            return ix, None
        if sid in PART_MOVED:
            ix = remap(item, PART_MOVED[sid])
            if g[0] in (None, "closed all year"):
                # (T278) a closed state has no label to check: held to the store's part `ix` being closed all year
                if closed.get(ix) != 1 or parts.get(ix, (None, -1))[1] < 1:
                    raise SystemExit(f"taps: PART_MOVED {sid} -> {ix}: golden {g} is closed, store part {ix} {parts.get(ix)} is not")
                return ix, None
            if same_part(g, parts.get(ix, (None, -1))) is not True or same_part(g, parts.get(part_ix, (None, -1))):
                raise SystemExit(f"taps: PART_MOVED {sid} -> {ix} does not describe the store: golden {g}, store {parts.get(part_ix)} at {part_ix}, {parts.get(ix)} at {ix}")
            return ix, None
        if sid in PART_GONE:
            now_in, why = PART_GONE[sid]
            hit = [ix for ix, p in parts.items() if same_part(g, p)]
            if hit or now_in not in parts:
                raise SystemExit(f"taps: PART_GONE {sid} does not describe the store: golden {g} is store part {hit}, now_in {now_in} in {sorted(parts)}")
            return None, {"item": item, "partIx": part_ix, "nowIn": now_in, "reason": why}
        if sid in PART_RECOUNTED:
            ix, _ = PART_RECOUNTED[sid]
            ix = remap(item, ix)
            lab, n = g
            got = parts.get(ix, (None, -1))
            if lab is None or got[1] == n or same_part((lab, got[1]), got) is not True \
                    or (ix != part_ix and same_part(g, parts.get(part_ix, (None, -1)))):
                raise SystemExit(f"taps: PART_RECOUNTED {sid} -> {ix} does not describe the store: golden {g}, store {got} at {ix}")
            return ix, None
        if part_ix not in parts:
            raise SystemExit(f"taps: {sid} names part {part_ix} of {item}, the store has parts {min(parts)}..{max(parts)}: "
                             "the release re-cut the water — declare the state in PART_MOVED / PART_GROWN / PART_GONE")
        if sid in PART_GROWN and isinstance(PART_GROWN[sid], tuple):
            part_ix = t517.setdefault(sid, PART_GROWN[sid][0])
            if part_ix not in parts:
                raise SystemExit(f"taps: PART_GROWN {sid} -> {part_ix}: the store has parts {sorted(parts)}")
        elif sid in PART_GROWN and remap(item, part_ix) != part_ix:
            part_ix = t517.setdefault(sid, remap(item, part_ix))
        ok = same_part(g, parts[part_ix])
        if sid in PART_GROWN:
            if ok is not False:
                raise SystemExit(f"taps: PART_GROWN {sid} does not describe the store: part {part_ix} is the golden part {g} unchanged")
            # (2026-11-09) "the label differs" alone let a WRONG part pass: the grown part is named (label, section count)
            want = PART_GROWN_IS.get(sid)
            if want is None or tuple(parts[part_ix]) != want:
                raise SystemExit(f"taps: PART_GROWN {sid} -> {part_ix}: the store's part is {tuple(parts[part_ix])}, "
                                 f"PART_GROWN_IS names {want} — check it is the golden part grown, then name it")
            return part_ix, None
        if ok is False:
            raise SystemExit(f"taps: {sid}'s golden part {g} is not the store's part {part_ix} {parts[part_ix]}: "
                             "the release re-cut the water — declare the state in PART_MOVED / PART_GROWN / PART_GONE")
        if g[0] == "closed all year" and closed.get(part_ix) != 1:
            # the label cannot tell, the closure can: a renumbering put an open part at a closed state's index (T67)
            raise SystemExit(f"taps: {sid}'s golden part is closed all year, the store's part {part_ix} {parts[part_ix]} is "
                             "not: the release renumbered the water — declare the state in PART_GONE")
        return part_ix, None

    def ends_at(item):
        return {ix: (s.s(lo), s.s(hi)) for ix, lo, hi in
                c.execute("select part_ix, lo_s, hi_s from part where item_ord=?", (ord_of[item],))}

    # the cell's frame ids: the five always-on sections, then any optional section the store carries (T810: `trout`,
    # contract.OPTIONAL_SECTIONS); the app's harness reads the same columns, so a side release's taps name them too
    have = {r[1] for r in c.execute("pragma table_info(cell)")}
    CELL_COLS = ("ladder", "rows", "gear", "licence", "display") + tuple(k for k in ("trout",) if k in have)
    CELL_SQL = f"select {', '.join(CELL_COLS)} from cell where akey=? and s=?"

    def tap(item, part_ix, month, day, weekday):
        o = ord_of.get(item)
        if o is None:
            return {"error": "no item"}
        row = c.execute("select akey from part where item_ord=? and part_ix=?", (o, part_ix)).fetchone()
        akey = row[0] if row else None
        if akey is None:
            raise SystemExit(f"taps: part {part_ix} of {item} has no answer key")
        seg, mom, nseg = c.execute("select seg, mom, nseg from akey where akey=?", (akey,)).fetchone()
        starts = json.loads(c.execute("select starts from seglist where seg=?", (seg,)).fetchone()[0])
        moms = None
        if mom is not None:
            moms = [M[i] for i in json.loads(c.execute("select ix from segmom where mom=?", (mom,)).fetchone()[0])]
        si = E.segment_index(starts, day_of((month, day)), moms, weekday, False)
        cell = c.execute(CELL_SQL, (akey, si)).fetchone()
        # the display frame of every day of the leap calendar, each at ITS OWN weekday in 2026 (page v36 segOf(w, md) =
        # segAt(w, md, weekdayOf(md), false), the snapshot's runsOf); day 60 (Feb 29, absent in 2026) at its first moment
        days = []
        for d in range(1, 367):
            if moms is None:
                sd = E.segment_index(starts, d, None, None, False)
            elif d == 60:
                sd = _first_moment(starts, d)
            else:
                sd = E.segment_index(starts, d, moms, WD_OF_DAY[d], False)
            days.append(c.execute("select display from cell where akey=? and s=?", (akey, sd)).fetchone()[0])
        return {"item_ord": o, "akey": akey, "seg": seg, "mom": mom, "nseg": nseg, "starts": starts, "moments": moms,
                "s": si, "cell": dict(zip(CELL_COLS, cell)), "displayByDay": days}

    def leap(cid, item, part_ix, year, month, day):
        wd = weekday_of(year, month, day)
        akey = c.execute("select akey from part where item_ord=? and part_ix=?", (ord_of[item], part_ix)).fetchone()[0]
        seg, mom = c.execute("select seg, mom from akey where akey=?", (akey,)).fetchone()
        starts = json.loads(c.execute("select starts from seglist where seg=?", (seg,)).fetchone()[0])
        moms = None if mom is None else [M[i] for i in json.loads(c.execute("select ix from segmom where mom=?", (mom,)).fetchone()[0])]
        rd = reading_day_of((month, day))
        si = E.segment_index(starts, rd, moms, wd, False)
        cell = c.execute(CELL_SQL, (akey, si)).fetchone()
        return {"id": cid, "item": item, "partIx": part_ix, "date": f"{year}-{month:02d}-{day:02d}", "weekday": wd,
                "readingDay": rd, "akey": akey, "starts": starts, "moments": moms, "s": si,
                "cell": dict(zip(CELL_COLS, cell))}

    out = {"meta": {"generator": "app/tools/regs-recut/taps.py", "store": {k: meta.get(k) for k in ("format", "section_handles", "reach_digest", "rule_ids_sha256", "answers_sha256", "store_digest", "layout")},
                    "golden": G["meta"].get("sha"), "version": G["meta"].get("version"), "year": 2026}, "states": {}, "unnamed": [],
           "leap": [leap("zymoetz_20360229", "gnis:3137", 0, 2036, 2, 29), leap("zymoetz_20360228", "gnis:3137", 0, 2036, 2, 28),
                    leap("zymoetz_20280229", "gnis:3137", 0, 2028, 2, 29), leap("zymoetz_20280228", "gnis:3137", 0, 2028, 2, 28)],
           "gone": {}, "tidal": {}, "recut": {}}
    def _pix(st):
        return int(st["part"]) if st.get("part") not in (None, "") else 0
    resolved, problems = resolve_all(
        G["states"],
        lambda sid, st: resolve(sid, st, by_name.get(st["water"]), _pix(st)) if by_name.get(st["water"]) else (_pix(st), None),
        lambda sid, st: ends_at(by_name[st["water"]]) if by_name.get(st["water"]) in ord_of else None)
    # (T765) a closed golden part must be declared by its ends, tapped or not gone
    undeclared = sorted(sid for sid, st in G["states"].items() if closed_state(st) and sid not in CLOSED_ENDS
                        and sid not in PART_GONE and sid not in PART_TIDAL)
    problems += [f"taps: {sid}: a closed golden part with no declared ends — add it to CLOSED_ENDS" for sid in undeclared
                 if not any(p.startswith(f"taps: {sid}:") for p in problems)]
    if problems:
        raise SystemExit(f"taps: {len(problems)} stale declaration(s):\n  " + "\n  ".join(problems))
    for sid, st in G["states"].items():
        item = by_name.get(st["water"])
        part_ix = _pix(st)
        md = st["md"]; month, day = md // 100, md % 100
        wd = WEEKDAYS[datetime.date(2026, month, day).weekday()]
        ix, gone = resolved[sid]
        if gone is not None:
            out["tidal" if sid in PART_TIDAL else "gone"][sid] = {**gone, "md": md, "date": f"2026-{month:02d}-{day:02d}", "weekday": wd}
            continue
        out["states"][sid] = {"item": item, "partIx": ix, "md": md, "date": f"2026-{month:02d}-{day:02d}", "weekday": wd,
                              **({"goldenPartIx": part_ix} if ix != part_ix else {}),
                              **({"grown": grown_why(sid)} if sid in PART_GROWN else {}),
                              **({"tidal": {"reason": PART_TIDAL[sid][2], "tidalPartIx": PART_TIDAL[sid][1]}}
                                 if sid in PART_TIDAL else {}),
                              **({"recounted": {"reason": PART_RECOUNTED[sid][1], "sections": store_parts(item)[ix][1]}}
                                 if sid in PART_RECOUNTED else {}),
                              **(tap(item, ix, month, day, wd) if item else {"error": "no water"})}
    # the waters whose parts the release re-cut: every state of one sees a different list of parts than the golden's
    for sid, gix in t517.items():
        out["recut"][by_name[G["states"][sid]["water"]]] = T517
    for sid in (*PART_MOVED, *PART_GROWN, *PART_GONE, *PART_TIDAL):
        if sid in GONE_NOT_RECUT or sid in t517:
            continue
        w = by_name[G["states"][sid]["water"]]
        out["recut"][w] = RECUT_WHY.get(sid) or out["recut"].get(w) or MOVED_WHY.get(sid) or T115
    decl = [set(PART_MOVED), set(PART_GROWN), set(PART_GONE), set(PART_RECOUNTED), set(PART_TIDAL)]
    twice = sorted(x for i, a in enumerate(decl) for b in decl[i + 1:] for x in a & b)
    if twice:
        raise SystemExit(f"taps: states declared in two categories: {twice}")
    stale = sorted(set().union(*decl) - set(G["states"]))
    if stale:
        raise SystemExit(f"taps: declared states not in the golden: {stale}")
    # unnamed: an evenly spaced sample of handles whose akey is past the named range, half streams and half the rest
    # (wetlands outnumber streams at the top of the handle range; T183's sample held 3 streams, none on its region's base)
    akeys = s.section_akeys()
    first = s.static("answers.unnamed")["first"]
    hs = sorted(h for h, k in akeys.items() if k and k - 1 >= first)
    pool = hs[::max(1, len(hs) // max(1, a.unnamed * 20))]
    named = [(h, s.unnamed_name(h)) for h in pool]
    streams = [p for p in named if p[1].startswith("Unnamed stream")]
    rest = [p for p in named if not p[1].startswith("Unnamed stream")]
    half = a.unnamed // 2
    pick = [g[::max(1, len(g) // max(1, n))][:n] for g, n in ((streams, half), (rest, a.unnamed - half))]

    AREA_CLOSURES = ("zp:superior_closures", "zp:national_park_reserves")

    def base_only(h: int) -> bool:
        """The section's rule set is its region's base alone (golden.ts `baseUnnamedStream`): no tributary rule, and every rule
        of its own a zone's (`z...`), never an area's (T1647, r-fe932c00c8d0: Alaksen National Wildlife Area's stream, closed
        all year by the area's own rule, has no tributary rule either), nor the province's closure of its reserves and parks
        (`AREA_CLOSURES`: they start with `z` too)."""
        (rs,) = s.con.execute("SELECT ruleset FROM akey WHERE akey = ?", (s.akey_of(h),)).fetchone()
        row = s.con.execute("SELECT j FROM ruleset WHERE set_id = ?", (rs,)).fetchone()
        if row is None:
            return False
        rules = s.val("ruleset", row[0])
        entries = [s.val("rule", s.con.execute("SELECT j FROM rule WHERE rix = ?", (r,)).fetchone()[0])["entry_id"]
                   for r in rules["reach"]]
        return not rules.get("trib") and all(e.startswith("z") and e not in AREA_CLOSURES for e in entries)
    # (2026-10-27, r-8b43fb267199) the even sample can hold no stream on its region's base alone, which the edge_unnamed
    # fixture needs: then the first such stream of the pool takes the LAST stream slot (the first, 634, is the Harris
    # Creek tributary WaterScreen.unnamed.test.tsx taps)
    if pick[0] and not any(base_only(h) for h, _ in pick[0]):
        alt = next(((h, nm) for h, nm in streams if base_only(h) and (h, nm) not in pick[0]), None)
        if alt is None:
            raise SystemExit("taps: the release's pool holds no unnamed stream on its region's base alone (golden.ts "
                             "`baseUnnamedStream` needs one)")
        pick[0] = pick[0][:-1] + [alt]

    def trib_closed(h: int) -> bool:
        """(T980) Closed all year by its tributary rules (WaterScreen.unnamed.test.tsx `tribClosedUnnamed`): every
        segment's display is closed, and every rule that closes it (`closers_of`, the banner's chain) is one of the
        section's tributary rules."""
        k = s.akey_of(h)
        (rs,) = s.con.execute("SELECT ruleset FROM akey WHERE akey = ?", (k,)).fetchone()
        row = s.con.execute("SELECT j FROM ruleset WHERE set_id = ?", (rs,)).fetchone()
        trib = set((s.val("ruleset", row[0]).get("trib") or []) if row is not None else [])
        frames = [s.val("display_frame", s.con.execute("SELECT j FROM display_frame WHERE id = ?", (d,)).fetchone()[0])
                  for (d,) in s.con.execute("SELECT display FROM cell WHERE akey = ? ORDER BY s", (k,))]
        return bool(trib) and bool(frames) and all(
            f.get("status") == "closed" and set(closers_of(f.get("closing") or [])) <= trib for f in frames)
    # (T980, r-fec3fab4c5aa) the even sample can hold no unnamed stream that a tributary rule closes all year, which
    # WaterScreen.unnamed.test.tsx taps (r-6258ffded676's sample held 844024; this one's 844054 is open part of the
    # year): then the first such stream of the pool takes the last stream slot that is not on its region's base alone
    # (that one the edge_unnamed fixture needs). (T1493, r-fe932c00c8d0) None in the pool: the release's first such
    # stream (the wetlands' keys joined the unnamed range, 93,732 -> 342,547 handles, so the pool holds fewer streams;
    # 875 pieces are closed so, 844 before). None in the release is an error, never a sample without one.
    if pick[0] and not any(trib_closed(h) for h, _ in pick[0]):
        alt = next(((h, nm) for h, nm in streams if trib_closed(h) and (h, nm) not in pick[0]), None)
        if alt is None:
            shut = {k for k, h in {akeys[h]: h for h in hs}.items() if trib_closed(h)}
            alt = next(((h, nm) for h in hs if akeys[h] in shut and (nm := s.unnamed_name(h)).startswith("Unnamed stream")), None)
        if alt is None:
            raise SystemExit("taps: the release holds no unnamed stream a tributary rule closes all year "
                             "(WaterScreen.unnamed.test.tsx needs one)")
        slot = max(i for i, (h, _) in enumerate(pick[0]) if not base_only(h))
        pick[0] = pick[0][:slot] + [alt] + pick[0][slot + 1:]
    for h, name in sorted(pick[0] + pick[1]):
        out["unnamed"].append({"handle": h, "akey": s.akey_of(h), "place": s.place_of(h), "name": name})
    Path(a.out).write_text(json.dumps(out, indent=1))
    bad = [k for k, v in out["states"].items() if "error" in v]
    print(f"taps: {len(out['states'])} states ({len(bad)} unresolved: {bad[:5]}), {len(out['unnamed'])} unnamed, {len(out['leap'])} leap -> {a.out}")
    for sid, v in out["states"].items():
        if "goldenPartIx" in v:
            how = "PART_MOVED" if sid in PART_MOVED else "PART_TIDAL" if sid in PART_TIDAL else "PART_RECOUNTED"
            print(f"taps: {sid} golden part {v['goldenPartIx']} -> store part {v['partIx']} ({how})")
    for sid in PART_GROWN:
        print(f"taps: {sid} part {out['states'][sid]['partIx']} grew (PART_GROWN): {grown_why(sid)}")
    for sid in PART_RECOUNTED:
        print(f"taps: {sid} part {out['states'][sid]['partIx']} recounted (PART_RECOUNTED): {PART_RECOUNTED[sid][1]}")
    for sid in PART_TIDAL:
        if sid in out["states"]:
            print(f"taps: {sid} part {out['states'][sid]['partIx']} is the freshwater remainder (PART_TIDAL): {PART_TIDAL[sid][2]}")
    for sid, g in out["tidal"].items():
        print(f"taps: {sid} TIDAL (golden part {g['partIx']}, tidal part {g['tidalPartIx']}): {g['reason']}")
    for sid, g in out["gone"].items():
        print(f"taps: {sid} GONE (golden part {g['partIx']}, now in part {g['nowIn']}): {g['reason']}")
    if bad:
        raise SystemExit(f"taps: {len(bad)} states unresolved: {bad}")


def _first_moment(starts, d):
    import bisect
    i = bisect.bisect_right(starts, d) - 1
    return starts.index(starts[i])


if __name__ == "__main__":
    main()
