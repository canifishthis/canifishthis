# T1855 — A temperature on the map was not on the page, and °F was not on the map

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1855 | A temperature on the map was not on the page, and °F was not on the map | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r29-far-2, r28-words-2).

## What changes
- The gauge's card has one more line where the gauge measures it: "Water 4.1 °C, measured at 04:00 PT". A reading that is too old is left out, as
  its dot is.
- With Imperial chosen, the dots of the Temperature map, its key and that line are in °F: "39.4 °F", "under 64.4 °F, 64.4–68 °F, 68 °F and over".
  To a tenth, because the edges are 18 and 20 °C: with whole degrees a dot could stand in the wrong row of the key.

Flow and water level stay metric (T1458).

## Owner
- [x] 2026-12-24 — Are these bugs? Yes to both, on the findings page. The words of the line are the card's: "Water 4.1 °C, measured at 04:00". "PT"
  is added, as on every time in the app.
