# T1671 — The app gives a salmon or limit answer where there is none

Status: IN PROGRESS — built; waits for its review and the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1671 | The app gives a salmon or limit answer where there is none | IN PROGRESS | — | review; merge after T1682 |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes to each ref below.

| ref | what was wrong | now |
|---|---|---|
| r2-open-1 | Back from a river to a tidal water kept the river's Salmon card | no card; the cause is fixed in T1682 (`useAsync`), the test is here |
| r4-again-1 | Back to an unnamed creek kept the last river's place line | no line; T1682 too, the test is here |
| web-use-11 | a river part outside B.C. said "Salmon: Closed" all year | asks no salmon, as a tidal page |
| r4-tidal-1 | the Nanaimo River's tidal part said "Closed" all year | "Closed" only on the days DFO closes it, else "Check DFO's page" |
| r4-tidal-3 | the Salmon map painted Nitinat Lake closed all year | tidal water and water outside B.C. have no colour there |
| core-regs-2 | Upper Arrow Lake's note named bull trout, not the limit | "(no more than 1, none under 60 cm)" follows the fish |
| core-regs-4 | a bait ban all year was three date ranges | one ban is one range; every day is "all year" |
| r4-again-3 | one failed read hid DFO's not-yet-placed rules for hours | asked again after 2 minutes, at most 5 times; the page follows |

The ruling "Every water not listed by DFO for salmon in any way is closed to salmon" stays for fresh water in B.C.

## Owner
- [x] 2026-12-22 — Is r4-tidal-1 a bug (no answer on days DFO does not close it)? → yes, with the note "We don't do tidal regs?" (2026-12-22)
- [x] 2026-12-22 — Should tidal water have no colour on the Salmon map (r4-tidal-3)? → yes (2026-12-22)
