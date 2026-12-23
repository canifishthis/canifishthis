# T1820 — The app says when DFO's closures are missing or old, and who closed a river

Status: IN PROGRESS — built on its branch; the words and looks wait for the owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1820 | The app says when DFO's closures are missing or old, and who closed a river | IN PROGRESS | — | the owner's pick, then its pull request |

Release: this release
Affects: both apps

Source: bug hunt r2-net-2, r14-free-1 and r15-lost-1, 2026-12-22. T1747 and T1748 fixed the loading; this says what is missing.

## What it does (proposal)
- A page DFO closes: "Closed by DFO", what is closed, DFO's own words with its dates, when it was checked, and a link to DFO.
- A page that says Open while DFO's closures were not read, or read too long ago: a box above it, in the in-season notice's look.
- The Rules map, and a water's own map: a bar while DFO's closures are missing or old, or the bait ban and fly-only marks are missing.
- One time limit for "too long ago": 30 hours (`STALE_AFTER.dfo`), the same as the in-season changes'. Fresh data never gets a notice,
  also not offline.

## Owner
- [ ] 2026-12-22 — Pick the look of the closed banner, the words, and the time limit. His note on the findings page (isbug-r2-net-2):
  "this is for finfish closures by dfo? we need to work out how to display this nicely. like what info.... maybe since it will always mean
  entire river closed it will jsut be in the closed banner that dfo fin fish closure is there, need a time frame for when they are stale
  like if you are offline with fresh data we dont want the notice..."
