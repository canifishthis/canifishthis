# T2099 — A pin button on a water's page saves a spot there

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2099 | A pin button on a water's page saves a spot there | OPEN | — | the change (app) |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-spots-9: How do you save a spot from a water's own page? → "A: Pin button" (2026-12-28)

## What was wrong
- **You cannot save a spot from a river’s own page.** A water’s page has Share and a cross, but nothing to save a
  spot. You must leave, open Spots, and find the water again.

## Work
- ui-spots-9: A pin beside Share opens the map with this water already picked; you only tap the place.

## Acceptance
- The pin button opens the pick map with this water chosen; Cancel returns to the water.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
