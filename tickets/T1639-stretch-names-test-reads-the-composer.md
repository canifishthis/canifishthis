# T1639 — stretch-names.test.ts pins the place composer's names, which its read path never loaded before T1611

Status: DONE — 6955a4f7c b4594b3b1 4ea18753d; the test pins the place composer's names; owner kept "Inside <area>" (RULINGS E35) (#1115)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1639 | stretch-names.test.ts pins the place composer's names, which its read path never loaded before T1611 | DONE | 6955a4f7c b4594b3b1 4ea18753d | — |

Release: this release
Affects: repo only

Source: `make test-all` on main 3c3ddc1d5 (r-b533cb47afd5), 2026-12-19: `app/tools/stretch-names.test.ts` (T517) failed 3
tests, 174 entries each in the two province-wide ones.

## Cause
A lagging test, no regression. `git bisect` (the test, r-b533cb47afd5): last good 1038190d1, first bad 9bdd50388 (T1611).
Before it, the node read path asked `water-shared` whether the release has `part_place`, got "no", and the test's groups
carried no place facts: `partName` fell back to `spanName` (the ends). T1611 fixed that read for the web (`sliceKeys`
`slice`, the water's row first; reverting both brings the old names back). The test now sees what the phone and web
show: the T1191 composer's names, as shipped in 1.0.0.

## The 174, by kind (each checked against its ruling's facts)
| kind | count | ruling |
|---|---|---|
| "Inside <area>", a binding area wholly around it is why it exists | 142 | T1191 (owner 2026-11-26), design rule 4 |
| "Inside <area>", a lone part in no-access land, both ends on its boundary | 17 | T1473 (owner 2026-12-16) |
| "Main channel" (mouth → source beside side parts) | 6 | T1191 Q10 |
| "Side channel" / "N side channels" / "Side channels inside <area>" | 9 | T1191 Q9, T1196; Robertson, Thelwood, MacMillan named 2026-12-08 |

Header and map never disagreed: the T700 failures were all "before the group", where the test's own expectation was
the old ends name. Two alike parts are told apart by km (rule 3), e.g. Kulaht Creek.

## Built
- Test 1: Fort Nelson part 2 reads "Inside Fort Nelson River Eco Reserve".
- Test 2: a part is named by its ends (`spanName`) unless one of the rulings above names it, whole string, and only where
  its place facts hold (`ruledName`); every water must have place facts; a floor per kind.
- Test 3 (T700): before the group, the header says the map's name for the unjoined entry.
- Mutation checks: Inside for a non-binding area, side channels never "inside", and no place facts each fail it.

## Owner
- [x] 2026-12-19 — RULINGS E35 (2026-11-28) still says "NOT COVERED, an open owner question: main-stem parts and whole
  waters are named by their ends (T517)". Since 1.0.0 the composer names 142 such parts "Inside <area>" (Fort Nelson
  River "Inside Fort Nelson River Eco Reserve", Beaverfoot River "Inside Yoho National Park", Kulaht Creek "Inside
  Pacific Rim National Park Reserve (km 0–0.5)" / "(km 0.8–1.1)"). Keep "Inside <area>" (then E35's line is closed) or
  go back to the ends?
  Answer (dialog, 2026-12-19, verbatim): "Keep "Inside <area>" (Recommended)". Recorded in RULINGS E35.
