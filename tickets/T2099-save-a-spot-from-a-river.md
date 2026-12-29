# T2099 — A pin button on a water's page saves a spot there

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2099 | A pin button on a water's page saves a spot there | IN PROGRESS — built, in its pull request | — | the merge; a tap beside the river on a phone (T1600 page) |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-spots-9: How do you save a spot from a water's own page? → "A: Pin button" (2026-12-28)

## What was wrong
- **You cannot save a spot from a river’s own page.** A water’s page has Share and a cross, but nothing to save a
  spot. You must leave, open Spots, and find the water again.

## What it does now
- **The pin (ui-spots-9 A).** A pin stands beside Share on all four views of a water, named "Save a spot here" for a screen reader. It opens the add
  page's map on the part the page showed, with that water picked, so only the place is asked for. Cancel on that map, and the phone's back, are the
  water's page as it was (route `WaterRoute.adding`, over the water like an open spot).
- **Only that water is picked** (the owner said no to ui-spots-7): it is taken by its id from the page. A tap on another river's line still changes it, and says so.
- **A place beside the river** takes the readings of the nearest part of that river (`nearestPart`, as the spot's rules); a tap on the line takes its own.
- The website has no spots, so it has no pin. Tests: "(T2099)" in `route.test.ts`, `startWater.test.ts`, `addSpot.render.test.tsx`, `AddSpot.test.tsx`,
  `Faces.share.test.tsx`, `back.test.tsx`.

## Work
- ui-spots-9: A pin beside Share opens the map with this water already picked; you only tap the place.

## After review (2026-12-29)
- A place put beside the river takes the readings of the part a saved spot's Rules button would open (`nearPart`, `SPOT_REACH_KM`), and in the part the page showed it keeps the very section the page was opened at.

## Acceptance
- The pin button opens the pick map with this water chosen; Cancel returns to the water.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
