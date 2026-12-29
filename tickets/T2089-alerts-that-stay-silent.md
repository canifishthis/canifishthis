# T2089 — A stocked lake's new number, a dip between two checks, and new dates in the bell

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2089 | A stocked lake's new number, a dip between two checks, and new dates in the bell | IN PROGRESS | — | the merge |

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

## What it does now
- When the app opens on a new release, a stocked lake alert takes the lake's new number, as saved spots and gauge alerts do. It keeps what it told.
  Two alerts that end on one lake become one: on when either was on, and nothing that either knew is told again.
- A gauge alert looks through the readings that the file holds (about 6 hours). If one since the last check was back over the line by the margin,
  and the newest is past the line, it rings. A peak that is over is not told. The 12 quiet hours and the big rise stay as they were.
- The phone keeps the printed dates of each in-season notice it read. Other dates now, changed since its last read, are marked "Updated".

## Not covered
- A dip that began and ended more than 6 hours before a check: the file no longer holds it.
- A level that goes by the tide's average, and the first check after ice: single readings say nothing there.
- The first read after this update has no kept dates yet. Only notices listed in the bell can be compared then.
- The Stocked fish part of a lake's page still looks up the exact number between a data release and the next stocking feed.

## Acceptance
Each was seen failing on the old code, then passing.
- [x] The alert follows the lake, as saved spots and gauge alerts already do: `release/alias.test.ts` "(T2089)".
- [x] If the readings show that the water went down and crossed the line again, the alert rings: `notify/check.test.ts`, `alerts.test.ts` "(T2089)".
- [x] The closure is marked "Updated" the next time the app opens: `inseasonInbox.test.ts` "(T2089)".
- [ ] Not checked: a real phone in the background.

Size: S.
