# T1663 — Gwillim and Muncho lakes: only one lake trout over 50 cm

Status: IN PROGRESS — built 2026-12-23, waits for the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1663 | Gwillim and Muncho lakes: only one lake trout over 50 cm | IN PROGRESS | fix(T1663) | waits for the data build, the diffs and the Mac test |

Release: this release
Affects: data

Owner 2026-12-22, a tap on his findings page, q-answers-1, "May both lake trout be 50 to 60 cm, or only one over 50 cm?": **"Only one
over 50 cm"**. It agrees with O5 (2026-11-26): "Keep the zone limit (Recommended)", which was noted then as "Build: none".
Pulled into the next release's one data build on 2026-12-22 by the coordinating chat, now that he has ruled on it. He can take it out.

## Why
Book, Region 7B: the lake rows (p.65) say "Lake trout daily quota = 2 (none under 40 cm or over 60 cm)"; the zone (p.64) says "not more
than 1 over 50 cm". The app lets both lake trout be 50 to 60 cm.

## Cause
`gwillim_lake.r1` and `muncho_lake.r1` in region-7.json carry an `exempts` that lifts the zone's `trout_char_quota.r2`.

## The change
Take that `exempts` off both rules. Atlin, Laidlaw, Bennett, Morley and Tagish (Region 6) print their own full size rule and keep
theirs. `test_competition.py::test_a_lakes_own_lake_trout_sizes_replace_one_over_50` pins Gwillim's lift today: move Gwillim out of it and
pin the opposite. `test_bundle_rule_rows.py` names both lakes too.

## Built (2026-12-23)
The two lifts are gone, and no other lift is derived in their place (`test_bundle_rule_rows.py` checks the corpus). The export guide
named Gwillim as an example of such a lift; it names Bennett Lake now. RULINGS Q33. `test_t1661_t1662_t1663_lake_rows.py`.

## Done when
- A test pins 2 lake trout a day, 40 to 60 cm, only 1 over 50 cm, on both lakes, and the five Region 6 lakes unchanged.
- The answers diff shows only these two lakes. No atlas build is needed.
