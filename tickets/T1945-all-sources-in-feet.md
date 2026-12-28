# T1945 — "All sources" gives feet and inches when Imperial is chosen

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1945 | "All sources" gives feet and inches when Imperial is chosen | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 52, `r52-others-4` (2026-12-24), live, on every water.

## The bug
With Imperial chosen the page says "50 cm (19.7 in)", but its list "All sources" said only "50 cm" and "within 100 m". The screen builds
that sheet again (`withDrawnSources`), after the step that adds feet and inches (`buildRegsPage`).

## Built
- `allsources.ts` `withDrawnSources` takes the chosen units and passes its sheet through the same step (`imperialDeep`). The units are a
  required argument, so a caller cannot forget them.
- Metric says the same as before. No data build is needed.

## Owner
- [x] 2026-12-24 — isbug-r52-others-4: yes, it is a bug.
