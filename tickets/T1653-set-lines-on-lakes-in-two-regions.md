# T1653 — A lake in two regions takes the stricter region's gear rule: no set lines on six lakes

Status: IN PROGRESS — built 2026-12-23, waits for the data build.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1653 | A lake in two regions takes the stricter region's gear rule: no set lines on six lakes | IN PROGRESS | fix(T1653) | waits for the data build, the diffs and the Mac test |

Release: this release
Affects: data

Owner 2026-12-22, asked if the stricter region also wins for gear on a lake that crosses a region line, verbatim: "Yes for
lakes crosses boundaries the stricter wins" (RULINGS Z4c). Then: "Add as ticket for next release".

## Why
Synopsis p.8: "You may only fish with a set line (an unattended line) in lakes of Region 6 and Region 7A." Dead fin fish is
allowed as bait there only "when set lining". The app shows "Set lines" as allowed, with dead fin fish while set lining, on six
lakes that are partly in another region (release `r-82fc4a03690c`, all 2,211 answer keys scanned):

| lake | id | regions | answer key |
|---|---|---|---|
| Kinbasket Lake | — | 4 and 7A | 1206 |
| Ross Lake | wbk:328966371 | 5 and 7A | 1215 |
| Ahbau Lake | wbk:329097613 | 5 and 7A | 1418 |
| Geese Lake | — | 5 and 6 | 1456 |
| Captain Harry Lake | — | 5 and 6 | 1980 |
| one unnamed lake (section handle 1887822) | — | 5 and 6 | 1980 |

Source: `docs/research/answers-audit/new-problems.md`, problem 7.

## Cause
`zp:set_lining.r1b` bans set lines everywhere, and `r1` lifts that ban for a lake in Region 6 or Zone 7A. A lake across the
line is in both regions, so the lift frees the whole lake. The dead fin fish bait rule (`bait.r2`) does the same.

## The change
A lift limited to some regions frees a lake only when every region the lake lies in has it. Make it the general rule for gear on
a lake in two regions, not a list of six lakes. The answer is built in `pipeline/deliver/answers/gear.py`.

Must stay as it is:
- Lakes in both 6 and 7A (Knewstubb Lake and three unnamed): set lines allowed.
- The unnamed lake in 7A and 7B: already not allowed.
- River pieces: only lakes were ruled on, and the Fraser keeps its printed bait ban exemption (L23).

## Done when
- A test pins a lake of 5 and 7A (not allowed), one of 6 and 7A (allowed), and the dead fish bait on both.
- The answers diff beside live shows only these six lakes, or each other change is explained.
- RULINGS Z4c no longer says "NOT ENFORCED".

## Built (2026-12-23)
- In the reader (`pipeline/deliver/bundle/read/ladder.py`, step 3), not in `gear.py`: the lift itself is what was wrong, and every
  answer reads it there. A lift of the province's rule that the book prints for some regions' lakes lifts nothing on a lake that also
  lies in another region. It leaves the answer with the reason "stricter region", and the rule it would have lifted holds.
- It reaches two rules only, `zp:set_lining.r1` and `zp:bait.r2`; a test lists them. Spear fishing for burbot (Regions 3, 5, 6, 7, 8)
  has no `water`, so rivers and lakes stay as they are: a lake in Region 4 already has Region 4's full ban.
- Run on the live release's 42 rule sets with two regions or more: only the five sets of the six lakes and of the unnamed lake in 7A and 7B
  change. On that last one set lines were already not allowed; only the rule it cites changes.
- `test_t1653_lake_in_two_regions.py`, with the switch off as the mutation.

## Which build
It rides the next release's one data build, with T1179 and T1645 (owner 2026-12-22: "Yes, fixes you already ruled on").
