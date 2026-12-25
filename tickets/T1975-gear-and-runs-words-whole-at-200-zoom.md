# T1975 — Gear values and fish names stay whole at 200 % page zoom

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1975 | Gear values and fish names stay whole at 200 % page zoom | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: findings page, `isbug-r80-twin-5` (bug hunt round 80). A neighbour of T1946 and T1954.

## The bug
A phone's browser at 200 % page zoom leaves a window of 160 to 215 px. The Gear tab printed "Singl/e barbl/ess hook" and the table of
fish runs "Steelhea/d".

## Built
- `GearLines.tsx`: under 280 px (`useNarrowWindow`, as the Keep tab) a value stands under its label.
- `RunsTable.tsx`: there the fish's name stands under its picture.
- Zoom is not blocked. The phone app keeps its own limit of 200 % text size (T1418) and is not changed.

## Owner
- [x] 2026-12-25 — isbug-r80-twin-5: yes to "the words go under their label". His note: "I thought we restricted max text size too". Told on the
  card: the phone app has that limit, this is the zoom of a browser.
