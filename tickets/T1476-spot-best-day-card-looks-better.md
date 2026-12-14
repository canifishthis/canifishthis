# T1476 — Spot "best day" card: make it look better

Status: IN PROGRESS — left (Claude): phone pictures of the best-day card and the day pane (Pixel and iPhone), on rc.3; merged #799 #813

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1476 | Spot "best day" card: make it look better | IN PROGRESS | — | Claude: phone pictures of the best-day card and the day pane (Pixel and iPhone), on rc.3 |

Source: owner 2026-12-09, phone screenshot of a spot's day forecast (`T1476-files/spot-day-forecast-phone.png`):
"add ticket for 0.12.1 for making this look better".

## What looks wrong in the picture
- The five day tiles (Today … Sun) are the same solid dark blue with nothing inside, so they do not show which day is
  better; only the outline marks the picked day (Fri).
- "Tap a day" stands alone in small text under the tiles.
- The reading is one plain block of text lines: "From 1 rated visit", "None of your rated visits looks much like this
  day", "Most like your 5★ visit on Tue 8 Dec (34% similar)", then rain / pressure / air temperature / wind as lines.
  It reads as a wall of words, and line 2 and line 3 seem to say opposite things.
- "Forecast checked just now" and the "ABOUT THIS SPOT" heading sit close under it with little space.

## Work
Load the ui-change skill (AGENTS 34c). Proposal first: 2-3 looks as pictures for the owner (one row, its delta), then
build the pick on the phone (spots are phone only: owner rule, web gets only web features). Use the shared parts and
tokens; words plain for ESL readers (one idea per line; the "none alike" and "most like" lines read as one statement).
Code: `app/packages/ui-native/src/BasinDays.tsx` (tiles, "Tap a day"), `app/packages/core/src/spotVisits.ts` (the
reading's words, ~L90), `app/packages/core/src/basinDays.ts` (L25). Related: T1318 (the prediction itself). Size: M.

## Owner
- [x] 2026-12-10 — Best-day card (Q7, A score tiles / B a row per day / C bars by score) → "A but the description sunder your selection should be a lot better formatted it should be a nice modern looking info pane." A; the reading card under the tiles gets new looks in round 2.
- [x] 2026-12-10 — Day info pane (Q31, round 2: A summary + rows / B stat tiles / C sections with a header band) → "summary +row is good make sure it is compatible in future with fish predictions too (knowledge on what makes a good day)". A; built so a later fish prediction (what makes a good day) can feed the same pane.
