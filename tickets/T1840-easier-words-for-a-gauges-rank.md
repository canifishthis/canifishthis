# T1840 — Easier words for how a gauge compares with past years

Status: IN PROGRESS — built, waits for the owner's look at the pictures

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1840 | Easier words for a gauge's rank | IN PROGRESS | — | the owner's yes to the pictures, then the pull request |

Release: this release
Affects: both apps

Source: the owner, 2026-12-23, on T1824's pictures.

## What changes
Every gauge said "Normal · higher than 7 days in 10 for this date". Now "Normal · more water than on 7 of 10 days at this time of year". One
module says it (`core/src/standing.ts`), so the page, the map label, the estimate, the spots, the alerts, the website's gauge pages and the
share card change together. The short form for a small place is "more than 7 of 10 days" (it was "7 in 10 days lower"). An alert's line is
"the level that 8 of 10 days are under at this time of year".

## Owner
- [x] 2026-12-23 — "everythign should be written as if esl is using it" (findings page, q-words-57).
- [x] 2026-12-23 — Which words are easier? (q-words-61) A: "More water than on 7 of 10 days at this time of year", and for low water "Less
  water than on 8 of 10 days at this time of year".
- [ ] 2026-12-23 — Do the pictures look right? (findings page)
