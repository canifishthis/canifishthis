# T2205 — The Licence section of the Rules page as two cards

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2205 | The Licence section of the Rules page as two cards | IN PROGRESS | | The merge; a listen with a screen reader |

Release: this release
Affects: both apps

## Owner
- [x] 2027-01-02 — "please make a proposal on how to clean up the license section in rules for 1.1 to match our new styles".
- [x] 2027-01-02 — picked from real screenshots, with the words in them: "A: two cards" ("You need" and "Also, only if…" become cards like Facts, with fish pictures and the
  yearly price at the right). New words: "Lower price, or no licence needed", and shorter lines such as "You fish for steelhead, even to release them".

## What changed
- "You need" and "Also, only if…" are each a card in the Facts style. A document's row: its name, when it is needed, its yearly price at the right (or its only price), its other prices under it.
- A conditional row shows its fish (a chinook for the salmon stamp). On a narrow phone or with large text the picture goes first, then the price moves under the name.
- The box with the water's class is gone where the Classified Waters Licence's own row can say it, and the steelhead stamp's dates stand on the stamp's row. Where no row can say them
  (no stamp row, a waiver, a stamp with no "at any other time", units whose dates differ) the box or its sentence stays. No sentence is lost: `licence.ts` decides, the cards only draw.
- A resident's book terms stand behind a line ("Lower price, or no licence needed", "From the B.C. Synopsis"); a visitor's limits stay open.
- A visitor under 16: the two ways are two rows, and the second lists each document with its price on its own line.
- Visitors' closures, notes and a box no row can say stand in a small card over "You need".
- The line under the buttons that said the picked angler again is gone: the buttons say it.

## Not checked
A screen reader. Android's list of what is on the screen gives a row as its name, yearly price, when, other prices. Both phones were looked at on 2027-01-02 (the Mac).

## Test
`core/src/regs/licence.test.ts` (T2205: what each row says, and when a box stays); `ui-native/src/regs/methods-licence.render.test.tsx`, `rhythm.test.tsx`, `a11y.test.tsx`.
On a phone: step 86 in [cloud-mac-checks.md](T1600-files/cloud-mac-checks.md).
