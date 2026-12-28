# T1880 — The closed trout row says a number only where one limit covers the trout

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1880 | The closed trout row says a number only where one limit covers the trout | IN PROGRESS | — | the data build |

Release: this release
Affects: data

Source: his notes on q-words-87 and r43-line-3 (2026-12-24), then the card q-words-89 with four pictures.

## Owner
- [x] 2026-12-24 — q-words-87, how the closed row says it where only hatchery trout may be kept → "b" (Only "hatchery only"), with
  the note "Hatchery only makes sense but we don't want to start putting everything into the short form text which this
  could quickly become so maybe for complex cases it should say no numbers and just prompt user to open to see"
- [x] 2026-12-24 — r43-line-3 → yes, with the note "Same thing as previous question I think we need a general way to handle this"
- [x] 2026-12-24 — q-words-89, "When should the closed "Trout and char" row show a number?" → "a"

## Built
- One limit covers the trout: the number, "5 a day". Every fish must be a hatchery fish: "2 a day, hatchery only".
- "open to see", with no number: limits differ by fish (two boxes, or two numbers such as the Vedder's old "2 or 4 a day"), or a
  rainbow or cutthroat trout must go back, or has a smaller limit inside the number (Kamloops Lake: 5 a day, only 2 rainbow;
  about 70 waters, found by the second review). A limit by length ("only 1 over 50 cm") leaves the number. Bull trout, lake trout or steelhead that go back leave the number.
- `trout/table.py Body._folded`, held by its own reading of the table in `trout/check.py fold_expected`.
- 18,922 waters and parts of the staging release, December 24: a number on 72 %, "open to see" on 7 %, release or closed on
  21 %. In July 91 %, 7 % and 1 %. The card's counts were the same.
- Tests: `test_t1880_closed_trout_row.py`.
