# T1657 — Nilkitkwa Lake: set lines are allowed, as the book and the ruling say

Status: IN PROGRESS — built with T1675 (r3-gear-2); waits for its PR and the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1657 | Nilkitkwa Lake: set lines are allowed, as the book and the ruling say | IN PROGRESS | — | T1675’s PR, the release build, the answers diff |

Release: next release
Affects: data

RULINGS G4 (2026-10-07, Q32), as recorded there: "Set lining is allowed on Region 6 and Zone 7A lakes unless the table says otherwise,
so a fly-only rule does not forbid it." Its example: "Nilkitkwa Lake: set lining is allowed." That is the ruling's text; the owner's
own words were not found in the repo. Pulled into the next release's one data build on 2026-12-22 as a fix he had already ruled on
(his pick on the card: "Yes, fixes you already ruled on"). This lake was not named on that card: the coordinating chat added it,
and he can take it out.

## Why
Synopsis p.53, the lake's own row: "Fly fishing only, bait ban (EXCEPT dead fin fish may be used as bait when set lining; see page 8
in the Provincial Regulations)". The app lists "Set lines" under Not allowed, all year, and does not show the dead fin fish line
(wbk:329026685, answer key 1312 of release `r-82fc4a03690c`). The app is too strict here. No other lake has this fault.

## Cause
The stored rule is right: `nilkitkwa_lake.r1` says fly fishing only `unless` set lining. `pipeline/deliver/answers/gear.py` never
reads a clause's `unless`, so fly fishing only bans set lines, and the bait line goes with it. The test for G4 checks the stored rule,
not the answer.

## The change
Read `unless` in the gear answer, as a general rule. Only two stored clauses carry one: this rule, and the 1 kg weight limit (its
downrigger weights). Check that the second one's answer does not move, or explain it.

Same file as T1653 (lakes in two regions): build them together, one after the other.

## Done when
- A test pins the answer, not only the stored rule: set lines allowed on Nilkitkwa Lake, dead fin fish while set lining, and no
  other bait.
- The answers diff shows only this lake (beside T1675’s own changes, its table).
