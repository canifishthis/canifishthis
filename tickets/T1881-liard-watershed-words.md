# T1881 — The Liard watershed is said as a place, with a link to its map

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1881 | The Liard watershed is said as a place, with a link to its map | IN PROGRESS | — | the data build |

Release: this release
Affects: both apps, data

Source: r41-eyes-2 (bug hunt, 2026-12-24).

## Owner
- [x] 2026-12-24 — r41-eyes-2, shown the new words "every water in the Liard River watershed", with a link to page 63 of the
  book → yes

## Built
- "counted across every water in LIARD RIVER WATERSHED (see map on page 63) you fish" reads "counted across every water in the
  Liard River watershed (map p.63) you fish" (`rows/groups.py scope_words`).
- The app makes "p.63" a link to the book (`regs/book.ts mapPageLine`, `KeepVM.troutAway`). An app without it shows the words.
- Tests: `test_t810_cutover.py`, `TroutCard.test.tsx`.
- Not touched: "BOWRON LAKE Park (other than Bowron Lake)" also stands in capitals. It was not on the card.
