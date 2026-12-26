# T2051 — A gauge's share picture: the sentence is whole, and each line of the scale has its own number

Status: DONE — merged 2026-12-26 (61e9c030b, PR 1443)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2051 | A gauge's share picture: the sentence is whole, and each line of the scale has its own number | DONE | 61e9c030b | — |

Release: this release
Affects: web app

Source: seen while T2028 was drawn. "Far lower than normal · less water than on almost every…" was cut, and a week that hardly moved had the scale 0.003, 0.004, 0.004.

## Owner
- [x] 2026-12-26 — isbug-share-cut-1: yes to "The sentence is whole." No note. The card: a third line; if there is no room, a shorter sentence comes to him as a question.
- [x] 2026-12-26 — isbug-share-scale-1: yes to "Each line of the scale has its own number." No note.

## Built (`workers/feeds/src/gauges/card/card.ts`)
- The sentence takes the lines it needs, and ends before the scale's numbers begin. Under a gauge name of two lines it is in the picture's small letters where the
  large ones would run into the forecast. No sentence had to be made shorter.
- `scaleOf`: the numbers have the decimals their step needs. Where three lines would have long numbers, there are two.

## Checked
Six pictures drawn and looked at: names of one and two lines, small and large flows, a level, an old reading. Two new tests.
