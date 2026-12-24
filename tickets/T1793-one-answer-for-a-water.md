# T1793 — One function gives a water's answers, salmon and game fish apart

Status: OPEN — nothing built yet; merges after 1.1.0 is cut

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1793 | One function gives a water's answers, salmon and game fish apart | OPEN | — | all of it |

Release: next release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 1 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"
- [x] 2026-12-22 — Dawson, on the first wording ("one place decides open or closed"): "One open or closed makes no sense they are 2
  different rulesets... Can have no salmon but yes game fish. Not vise versa theo game fish closure means salmon closed too."

## Work

1. One core function takes a water, a day, the book's rules and the DFO feed, and gives BOTH answers: salmon and game fish.
   Each follows its own rules. A closure of all game fish closes salmon too; a salmon closure never closes game fish.
2. The water page, a fish's page, the map, search and the website read it.
3. A test asks all five for the same water and day and compares them, with salmon closed and game fish open among the cases.

Checked first, on staging release r-82fc4a03690c, every stretch with rules of its own (905,854) on 366 days: a full day
closed to game fish is always closed to salmon too, with no exception. Closures for part of a day are the one gap
(bug r6-combos-2: four waters in late August).

Built after the open bug fixes in the same files merge.
