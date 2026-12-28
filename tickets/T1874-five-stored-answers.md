# T1874 — Five stored answers agree with their own rules

Status: IN PROGRESS — built; its text needs a new data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1874 | Five stored answers agree with their own rules | IN PROGRESS | — | the pull request and the data build |

Release: this release
Affects: both apps, data

Source: bug hunt rounds 34 to 36 (2026-12-24). All five are live. Each is a sentence the pipeline stores, so it changes on a
screen only after the next data build.

## Built

| finding | water | before | now |
|---|---|---|---|
| r34-fish-4 | Kitimat River and its creeks, hatchery rainbow trout | Any size | 50 cm (20 in) or less |
| r34-fish-4 | the same, "Steelhead: release" | no word on what a steelhead is | a rainbow over 50 cm (20 in) |
| r36-rest-1 | Kitimat River, "Kept 1 at a lake?" | Keep 4 more here. | Keep 1 more here, or 4 if they’re hatchery rainbow trout. |
| r36-rest-1 | Lardeau River, the same | Keep 4 more here. | Keep 2 more here, or 4 if they’re rainbow trout. |
| r36-rest-1 | Peace River below Highway 29, the same | Keep 3 more here. | Keep 2 more here. |
| r34-fish-2 | Little River and Nicola River, January 1 on | sturgeon and kokanee: "You can keep them from Jul 1" | their own line, with no such date |
| r34-fish-3 | Nicola Lake and others, Spear or bow | Burbot allowed. | Not for burbot here. |
| r34-fish-3 | Little River and Nicola River on closed days | ✓ Crayfish traps | not listed |
| r35-sheets-1 | Whitetail Lake, bull trout's sheet | Counts toward the 20 in all, … | Counts toward the 5, … Only brook trout may go past 5, up to 20 in all. |

- `trout/table.py`: a rainbow stops at the steelhead size where the rule that says so is stored beside the count.
- `rows/groups.py`: the lake line leads with the share, and names the fish that may go past it. `trout/check.py` now proves the
  number for the other fish, and for each lifted fish alone. Before, it asked only for the best mix.
- `year.py`: a closed row is divided into one row for each different year. Trout and char stay together: the trout table says
  their dates. A day with the whole water closed is not touched: its page draws no fish line.
- `gear.py` `fit_the_keep_list` (RULINGS G13): a new optional field, `not_here`. Older apps leave the line out.
- `trout/sheets.py`, `trout/words.py`: the sheet's line for a box with two limits.

## How far it reaches
Counted by building all 8,187 trout and char answers of release r-82fc4a03690c again, before and after.
- Kitimat size: 20 answers of that river system. 13 other hatchery-only answers now say what their released steelhead are.
- Lake line: 36 answers, all where a stream lifts one kind of fish past its share.
- Two limits: 60 answers.
- Burbot: 10 named waters. Closed fish and crayfish traps: Little River and Nicola River.

## Known limit
The Kitimat also lets a person keep 2 hatchery steelhead past the share in summer. The lake line does not name them, because the
words agreed for it do not. On the Peace River the line says 2, which holds for every fish: 3 is right only for lake trout, and only
when the fish kept at the lake was not one. No answer of the release says a number that is too high.

## Proof
`test_t1874_stored_answers.py`: five waters' real rules (`fixtures/t1874_waters.json`), whole sentences, each fix with its
switch off. `test_answers_card_words.py` (the Vedder), `methods.test.ts`.

The build's own proofs of the table's text pass on every answer of the release. A second agent checked the change once (W69). It
found that the lake line said 3 on the Peace River after a lake trout, and that the proof refused the Kitimat's true line. Both are
mended and tested.

## Found by the Mac's dry run, 2026-12-26
The card check refused the 36 lake lines: it read the lifted fish from a row's `group`, which the cutover drops from the rows that
ship. `check.lifted_past_the_share` makes the card's totals again from the rules instead (`rows.assemble.totals_groups`), and the tests prove the lines on cut rows.

## Owner
- [x] 2026-12-24 — findings page, all "yes": `r34-fish-4`; `r36-rest-1` with the two new sentences on the card; `r34-fish-2`,
  "Put closed fish in one line only when they have the same rules all year."; `r34-fish-3`, "On days when burbot must be
  released, say “Not for burbot here”. Where crayfish are closed, leave out the crayfish traps."; `r35-sheets-1` with the new
  words on the card
- [x] 2026-12-24 — his note on `r34-fish-3`: "Also maybe we could say what non game fish are?" → a new idea, asked on its own
  card (`q-words-82`)
