# T1942 — B.C.'s own list of classified waters is checked against the book

Status: IN PROGRESS — built; it rides on the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1942 | B.C.'s own list of classified waters is checked against the book | IN PROGRESS | — | the data build |

Release: this release
Affects: both apps, data

Source: the owner's answer to q-words-100 (2026-12-24).

## Built

- **A copy of the list, with its date**: `data/curated/regulations/classified_waters_law.json`, 50 items of B.C. Reg. 125/90
  (Angling and Scientific Collection Regulation), Schedule A, current to December 22, 2026. Only the list: no guides, day
  quotas or fees. `python -m pipeline.regs.classified_law --read PAGE.html` writes it again from a saved copy of the page
  and prints what moved.
- **The check**: `python -m pipeline.regs.classified_waters --check` compares every class record with its item: the class,
  the days, the days of the steelhead stamp, and whether creeks that flow in count. A difference stops the data build. It
  runs with the fast checks and before a release.
- **The Sources page** has a row "B.C. fishing law, Schedule A" with the statement the King's Printer Licence asks for.

## What it found

75 class records against 50 items. They agree, once Deena Creek is done (T1941). Two differences stay, each named with its
reason: the Atnarko and Bella Coola with Burnt Bridge Creek (the book ties the stamp to the reopening of steelhead fishing,
the law says Exempt), and the Horsefly (T1876).

The check does not read a stretch's ends ("downstream of Limonite Creek"). A person reads those.

## Seen in the law, not acted on

Section 2.01 (10) says that a person who fishes the Atnarko or the Bella Coola needs no Classified Waters Licence there. The
app follows the book's p.43: no licence "until reopened to steelhead fishing" (T1879). Today both say the same.

## Owner

- [x] 2026-12-24 — q-words-100: "a" (yes, only that list). Note: "Yes except before 1.1 to make sure it is right as a test"
