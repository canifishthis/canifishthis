# T2090 — A link survives the restart for an update, and a Conditions map link opens

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2090 | A link survives the restart for an update, and a Conditions map link opens | IN PROGRESS | — | the merge |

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

## What it does now
- When you come back to the app by tapping a link or an alert, it does not restart. The water you tapped opens. The app restarts the next time
  you come back. The same while a link is still being read, or waits for "Try again" (`app/packages/ui/src/linkHold.ts`).
- A phone may tell of the tap just after the return, so a return waits 0.4 seconds before it restarts.
- A new app version from Google Play also waits with its install while a link is being read.
- "New data is ready" opens nothing, so that notification still restarts the app, as before.
- A map address with a tab opens the place on that tab, on the phone as on the website. With a tab and no place it opens the tab. Beside a water
  the tab is reported and passed over; beside a gauge the link is refused, as on the website.

## Acceptance
- [x] A test that fails today and pins this: The water you tapped opens. (`app/apps/mobile/src/linkRestart.test.tsx`)
- [x] A test that fails today and pins this: The app opens that place on the map.
  (`app/packages/ui/src/appLink.test.ts`, `app/tools/one-open.test.ts`)
- Not checked: on a phone, where the order of the tap and the return is the phone's own.

Size: S.
