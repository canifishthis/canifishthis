# T1820 — The app says when DFO's closures are missing or old, and who closed a river

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1820 | The app says when DFO's closures are missing or old, and who closed a river | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt r2-net-2, r14-free-1 and r15-lost-1, 2026-12-22. T1747 and T1748 fixed the loading; this says what is missing.

## What it does
- A page DFO closes: "Salmon Closed", "Game fish Closed", then "Closed by DFO": what is closed, DFO's own words with its dates, when it was
  checked, and a link to DFO. No fish list. The game-fish year bar draws DFO's closed days red (it was green all year beside "Closed").
- A page that says Open while DFO's closures were not read, or read too long ago: one box above it, with Try again in it (it asks the app's update check). Salmon rules that did
  not load are a line of that box.
- One DFO region's page can fail for days while the others are read: the map's line names it ("DFO closures in Region 5B last checked Dec 19").
- The Rules map, and a water's own map: a line while DFO's closures are missing or old, or the bait ban and fly-only marks are missing. The run
  timing's line is the same part now. Each can be closed; then it stays in the bell until it is fixed (`useStandingNotices`). The browser has
  no bell (T909): there a closed line stays away until the fault ends and comes again.
- Not changed: the ended-rules line (T1652) has no close on purpose; the slow and offline lines keep their own close (T1470, T1655).
- One time limit for "too long ago": 30 hours (`STALE_AFTER.dfo`), the same as the in-season changes'. Fresh data never gets a notice, also
  not offline.

## Owner
- [x] 2026-12-22 — What to say about DFO's closures? (findings page, isbug-r2-net-2) "this is for finfish closures by dfo? we need to work out
  how to display this nicely. like what info.... maybe since it will always mean entire river closed it will jsut be in the closed banner that
  dfo fin fish closure is there, need a time frame for when they are stale like if you are offline with fresh data we dont want the notice..."
- [x] 2026-12-22 — Where does DFO's closure stand? (q-words-44) "B: below the fish list", "below fish list but there shoul dbe no fish lsit
  here....", and on the picture "why is salmon listed here it is closed this is redundant". The new picture (q-words-48): yes.
- [x] 2026-12-22 — The warning on a page (q-words-45) "A: a box, with a link to DFO's page", and on the picture "try again should be in the notice
  not below with no style...". The new picture (q-words-49): yes.
- [x] 2026-12-22 — When is a copy old? (q-words-46) "30 hours".
- [x] 2026-12-22 — The lines on the map (q-words-47) "yes use it but it should be dismissable (then it is permanent notification in bell until
  fixed. other things like this should do that too)".
- [x] 2026-12-23 — A map line can be closed and the bell keeps it: is this how it should work? (q-words-50) "yes".
- [x] 2026-12-23 — DFO's closures are old in one region only: name the region, or the line for all of B.C.? (q-words-71) "A: name the region".
