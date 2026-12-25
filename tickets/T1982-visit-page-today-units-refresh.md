# T1982 — The visit's page: "Today", Imperial and "Refresh"

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1982 | The visit's page: "Today", Imperial and "Refresh" | IN PROGRESS | — | the pull request; a look on a phone |

Release: this release
Affects: mobile app

Source: bug hunt rounds 73, 77 and 78, cards isbug-r73-photos-1, isbug-r77-choices-4 and isbug-r78-press-3 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r73-photos-1: "When the hour would be later than now, the app takes the hour of now. No new words."
- [x] 2026-12-25 — "yes" on isbug-r77-choices-4: "The lower table gets the chosen units. The upper one also says which units it has."
- [x] 2026-12-25 — "yes" on isbug-r78-press-3: "It says the sentence that the Spots list already has: “You have no connection now. The app gets it
  when you are back online.”"

## What it does now
- A visit moved to today at an hour still to come takes the time of now (`shiftVisitDay`). A day that has not begun is still refused.
- "The week before" under "Source and notes" is in the reader's units: the figures, the row names, the rain line and what a screen reader says
  (`leadUpView`, `leadUpRows`).
- The upper table names the unit of each row ("Air °F", "Rain in"); its first column is a little wider for that (`VisitTableView.tsx`).
- "Refresh" on a visit's page, pressed with no signal, says so after the line that offers it. The page's own quiet ask says nothing (T1813).

## Checked
Tests of the words, the table and the page. Not checked: a real phone (line 36 of T1600-files/cloud-mac-checks.md).
