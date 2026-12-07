# T1075 — A lake's Gear line "Not allowed: Water insects and crayfish · Not on lakes." reads oddly

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1075 | A lake's Gear line "Not allowed: Water insects and crayfish · Not on lakes." reads oddly | OPEN —  | | planning chat 2026-11-24 |

Source: the 0.9.1 chat, 2026-11-24, seen on Dick Lake while working T1051. Picture:
`docs/app-integration/T1051-shots/report-now.png`.

## Work
1. Find what the two halves mean (bait not allowed; a rule that does not apply on lakes?) and which printed rule each
   comes from.
2. Reword so a lake shows only what holds on a lake, in one plain sentence; every other water with the same line
   changes with it (state the count).

## Acceptance
Before/after picture; a test on the wording; the count of waters whose line changed.

Severity: low (wording; the rule itself is not known to be wrong). Release: 0.9.2, or with T1051 in 0.9.1 if it is
the same code path. Model: Opus (rule wording from the cascade). Size: S. Owner: no.

## Owner (2026-12-07)
- [x] Look (picture `T1411-files/step5-a/T1075-*.png`) → "A: no note on a lake": under "Not allowed" on a lake the row carries no note; streams keep "On streams.".
