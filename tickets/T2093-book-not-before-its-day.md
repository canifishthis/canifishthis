# T2093 — A release refuses a rule book that has not started yet

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2093 | A release refuses a rule book that has not started yet | OPEN | — | the fix (release step) |

Release: this release
Affects: repo only

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-next-book on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
  Only the first step is approved. Switching by the book's first day in the app is a choice for later.

## What was wrong
- If the next rule book is released before April 1, its rules apply at once. The next book starts on April 1, 2027. If its data goes out on
  March 25, so that phones have it in time, the app uses the new rules for March 25 to 31 and says that they are up to date.

## Work
- Now: the release refuses a book that has not started, and the yearly steps name the day. Later: the data holds the first day, so that
  phones can load the book early and change over on April 1.

## Acceptance
- A test that fails today and pins this: The app does not show a book’s rules as today’s before the book’s first day.

Size: S.
