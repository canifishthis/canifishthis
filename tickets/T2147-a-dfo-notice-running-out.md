# T2147 — When only a DFO notice runs out the page says Check DFO, not Opens

Status: IN PROGRESS — built, in pull request 1515 with T2140

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2147 | When only a DFO notice runs out the page says Check DFO, not Opens | IN PROGRESS | — | the merge |

Release: next release
Affects: both apps

Source: the check of "Opens Apr 1" for rc 3; findings page `more-notice-end`, Dawson's answer of 2026-12-29: "Yes, fix it".

## What was wrong
DFO notice FN0780 closes Kuthai Lake and the Silver Salmon River below it from May 15, 2026 to March 31, 2027. The page promised
"Opens Apr 1" with a green bar from April 1 to May 14, only because the notice runs out then. From April 1 the same page says "Check DFO".
DFO closed these waters in 2025 and 2026, and sent both notices in July.

## What changes
- A notice that leaves days of the year out has two places while it is in force: its own, which wins on its days, and its `-ended` one, which
  answers "Check DFO" on the others. Before, the second place came only once the notice had run out.
- The feeds worker (`dfo/notices.ts`) and the data build (`notices.py`, `notice_places.py`) do the same.
- The list of notices in force (`live.ts`) does not count a notice twice.
- A closure the region's own page states stays "Closed": sockeye, pink and chum read closed from April 1 to May 14, and only chinook and coho,
  which that page would open, read "Check DFO". The ended place gives way to a closure of the next answering place (`live.speaker`,
  `deliver.salmon.verdict_on`, core `speakerOf`). Before this, a notice that had already ended hid that closure too.
- A water that the page does not name itself, but only covers as a side stream of a wider river, reads "Check DFO" too: the Taku River's
  row ("including tributaries") opened coho on the Silver Salmon River from April 1 to May 14. The ended place now stands before such a row
  (`deliver.salmon.own_first`), after the page's own row for the water. The order is part of the data build. Seen on the Mac's trial pictures.
- No new words. A season that DFO itself prints (Lina Creek coho, closed November 1 to December 31) still says "Opens Jan 1".

## Seen on the real app
Staging's web app with the new worker's feed: Kuthai Lake shows no "Opens" and a grey "See Salmon below" from April 1 to May 14; on April 1, 2027
it says "Check DFO"; Lina Creek is unchanged.

## Not verified
The data build's half is tested on fixtures only; it comes with the next data build. The worker's half reaches phones once it is deployed.
