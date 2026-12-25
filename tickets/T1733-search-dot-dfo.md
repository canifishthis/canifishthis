# T1733 — A search row says closed where DFO closes the river to all fishing

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1733 | A search row says closed where DFO closes the river to all fishing | IN PROGRESS | — | the pull request |

Release: next release
Affects: both apps

Source: r7-overlay-2 of the bug hunt of 2026-12-22. Dawson said yes on the All findings page (2026-12-22, no note), and on what a DFO
"Finfish closure" closes: "Okay to your decisions on the 2 things I was unsure of" (2026-12-22; the decision: a DFO row that says "Finfish
closure" closes trout too, other DFO closures stay salmon only).

- The bug: with the map on July 15, the Little Tahltan River was drawn closed and its page said closed, while its search row said "Its own
  rules". The row read the rule book's roll-up alone; the map also paints DFO's finfish closures (T796).
- Now a row reads its water's stretches on a day DFO shuts any stretch so: closed when each is closed by the book or by DFO, else the
  book's answer. The map draws DFO's closure over no-access land too, so there
  it counts as well (tidal water: neither, corrected in T1793); where DFO shuts nothing, those stretches do not count.
- Until the stretches are read the row has no dot, never the book's answer alone. On other days nothing more is read.
- Search opens on every tab, so it asks for the salmon facts itself: before, a search from Conditions still said "Its own rules".

No new words, no new look.
