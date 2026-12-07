# T1075 — A lake's Gear line "Not allowed: Water insects and crayfish · Not on lakes." reads oddly

Status: DONE (built 810d264aa, the owner's pick A of 2026-12-07; phone pictures not taken).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1075 | A lake's Gear line "Not allowed: Water insects and crayfish · Not on lakes." reads oddly | DONE | 810d264aa, 42ebec078, 47db6b4dc | — (phone pictures not taken) |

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

## Built (2026-12-07, T1411 step 5 lane A)
- Cause: the book's invertebrate bait ban holds at lakes; the gear frame says its reason `not_on_lakes` on the lake's ✕
  row, which read "Not on lakes." under "Not allowed". `core/src/regs/bait.ts` `baitItems` now says nothing for that reason
  on a ✕ row (`SILENT_ON_A_BAN`); a stream's ✓ "On streams." is unchanged. Test: `bait.test.ts` (whole notes, both kinds).
- Count: in release r-cb33c6f1a341, 7,364 named lakes (every one a lake) and 49 unnamed-water keys carry a `not_on_lakes`
  row on some day (393 gear frames); each loses the note.
- Pictures (Dick Lake `wbk:328989582`, Gear, web 900 and 390, light and dark): `tickets/T1411-files/step5-built/before-T1075-*.png`,
  `tickets/T1411-files/step5-built/after-T1075-*.png`. The phone draws the same `ui-native` list; phone pictures were not taken.
