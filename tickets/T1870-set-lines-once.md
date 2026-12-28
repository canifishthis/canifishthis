# T1870 — The set line rule stands once, and no sturgeon bait where sturgeon is closed

Status: IN PROGRESS — built; comes with the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1870 | Set lines once; no bait for a closed fish | IN PROGRESS | — | the Mac's data build |

Release: this release
Affects: data

Source: bug hunt round 30, refs `r30-trips-4` and `r30-trips-3`.

| ref | what was wrong | now |
|---|---|---|
| r30-trips-4 | on most of about 2,150 lakes in Regions 6 and 7A, Methods said two times that all game fish but burbot caught on a set line must be released: once from the region's row (p.49 for Region 6), once from p.8 | one line, "All game fish other than burbot — release all, taken on a set line."; both sources stay under "Who says so" (`gear.said_once`) |
| r30-trips-3 | the Pitt River below Pitt Lake said "White sturgeon: closed", and under Bait that dead fish may be used for white sturgeon | the bait line is left out where the fish is closed (`gear.shut_to`, RULINGS W4); the Fraser above Mission and the Harrison keep it |

The province's row still names the Pitt, as the book does; only the answer changes.

## Check on the data build
Tabor Lake: one line under Set lines. Pitt River, CPR Bridge to Pitt Lake: no word of sturgeon under Bait. Harrison River below the lake: the
sturgeon bait line is still there. No other gear answer moves.

## Found by the Mac's dry run, 2026-12-26
The answers step crashed on the first set line rule: the bundle carries a rule's `parts` as JSON text, the test's rules as a dict.
`gear.while_says` reads both now, and the test has a rule with `parts` as text.

## Owner
- [x] 2026-12-24 — Are these two bugs, with these fixes? → yes to each on the findings page (`isbug-r30-trips-3`, `isbug-r30-trips-4`)
