# T2089 — A stocked lake's new number, a dip between two checks, and new dates in the bell

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2089 | A stocked lake's new number, a dip between two checks, and new dates in the bell | OPEN | — | the fix (app) |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-stock-alert, hunt-alert-between, hunt-bell-dates on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- A stocked lake alert goes silent when a map update gives the lake a new number. An alert remembers the lake by the map’s own number. If a
  later map gives the lake another number, the alert never rings again. The only sign is a line under More, Notifications.
- A river alert can miss high water that came between two checks. The phone looks only at the newest reading when it checks. Example, an
  alert above 30 m³/s: it rang at 35, the creek fell to 24 for five hours in the night, then rose to 90. If the phone did not check in those
  five hours, the alert does not ring for the 90.
- The bell says nothing when a closure gets new dates and another notice follows. The Province moves the end of a closure from August 31 to
  September 30. Two days later it posts another notice. A phone opened after both shows only the second one as new.

## Work
- Add the stocked lake alerts to the step that already moves saved spots and gauge alerts.
- Look through the last 6 hours of readings, which the file already holds. Ring only if the water is over the line now.
- The phone compares the dates that it knew for a notice with the dates of now.

## Acceptance
- A test that fails today and pins this: The alert follows the lake, as saved spots and gauge alerts already do.
- A test that fails today and pins this: If the readings show that the water went down and crossed the line again, the alert rings.
- A test that fails today and pins this: The closure is marked “Updated” the next time the app opens.

Size: S.
