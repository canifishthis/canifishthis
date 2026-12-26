# T2011 — The Keep box and the map's two buttons at 200 % page zoom

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2011 | The Keep box and the map's two buttons at 200 % page zoom | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: findings page, `isbug-r91-twin-1` (bug hunt round 91). In 1.0.0 too. The same fault elsewhere: T1946, T1975.

## The bug
Elk Lake (Cariboo), "Trout and char" opened, a phone's browser at 200 % page zoom (a window of 195 px): "50 cm (20 in) or longer" stood one letter under
another, and "counts toward the 1" was printed over "Brook trout". The Map tab's "Downstream" and "Upstream" broke the same way.

## Built
- Under 280 px (`useNarrowWindow`) the box is one column: the picture, the name and its lines, then the words of the right column. The box folds as it
  does at the phone's large text (`useFolded`); the words also go under the picture.
- The two map buttons stand one above the other, as on the short card (T1418).
- From 280 px on nothing changes.
- Not touched: at 160 px the closed row "Salmon" on the Keep tab still runs a little past the edge.

## Owner
- [x] 2026-12-25 — isbug-r91-twin-1: yes. Note: "Could restructure layout if needed here... "
