# T1434 — The phone's Developer card has no way in: the map's © chip it hung on is gone on Mapbox

Status: IN PROGRESS — a long press on More > About's version row opens the card (development and staging only); left (Claude): the independent review, then merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1434 | The phone's Developer card has no way in: the map's © chip it hung on is gone on Mapbox | IN PROGRESS | — | the PR's independent review, then merge |

Source: Claude, 2026-12-05, found by the T1433 step 1 device walks (#636). Since T1431 (map bottom A, #633) a Mapbox map
draws the SDK's own (i) for its credits, not our © chip. The Developer card (T476: the Updates log's levers, the map
lab) opens only from a long press on that chip (`MapCredits` `onLongPress`, `app/apps/mobile/src/App.tsx`). So on
every phone build there is no way in now, and the test-bed steps that use it fail on both Mapbox devices: the updates
log and map lab steps (Android), and the two "Simulate offline" steps (iPhone), which then run online.

## Done (2026-12-06)
- The way in: a LONG PRESS on the app's version row in More > About (`InfoPages.tsx`, testID `about-developer-way`), only where
  `LAB_ON` (development and staging); production gets no handler. `MenuHost` mounts the same `DeveloperModal`; no new look, no new words.
  The app's value there is not selectable (a long press would select it). The web's © long press stays.
- Test: `menu/DeveloperWay.test.tsx` (production: no handler; development: the card opens; red when the gate is removed).
- Test bed: `open-updates-log` flows, `lib/lab.mjs` (the map lab) use it; the offline banner's words are read from core
  (`lib/app-words.mjs`) in `offline.mjs` and `null-clears.mjs`.

## What changes
- A new way in for development and staging builds only (never in a production build): for example a long press on
  the version line in More > About, or on another chip that every phone map still draws. Claude picks the
  least-change place that is already on screen in every build; no new look.
- The test bed's steps (updates log, map lab, "Simulate offline") move to it; the iPhone offline step runs offline again.
- A test that a production build has no way in.

## Not in this ticket
- The credits row's look (T1431, T1420).

Size: S. Fits a 0.12.0 small-fix batch (T1411).
