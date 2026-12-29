# T2090 — A link survives the restart for an update, and a Conditions map link opens

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2090 | A link survives the restart for an update, and a Conditions map link opens | OPEN | — | the fix (app) |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-link-restart, hunt-link-conditions on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- A tapped link is lost when the app restarts itself for an update. An update is ready, River A is open, and you come back by tapping a
  friend’s link to River B. The app restarts at once and shows River A again. It says nothing about the link. A second tap works.
- A map address copied from the website’s Conditions tab does not open in the phone app. You copy the website’s address while Conditions is
  open and send it to someone with the app. The app says that it could not open the link. The same address from the Rules tab works.

## Work
- Do not restart while a link or an alert is opening. Restart the next time you come back.
- Let the app read the tab from the address, as the website does.

## Acceptance
- A test that fails today and pins this: The water you tapped opens.
- A test that fails today and pins this: The app opens that place on the map.

Size: S.
