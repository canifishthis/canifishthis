# T1653 — A lake in two regions takes the stricter region's gear rule: no set lines on six lakes

Status: OPEN — ruled by the owner on 2026-12-22, not started.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1653 | A lake in two regions takes the stricter region's gear rule: no set lines on six lakes | OPEN | — | the fix below, a release data build beside live, the answers diff, a PR (W69 second review: it changes an angler answer) |

Release: next release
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

## Check before starting
The roadmap keeps the next release to small items that need no data build. This one needs the release data built again, so it goes
with a data build if there is one, or the owner is asked.
