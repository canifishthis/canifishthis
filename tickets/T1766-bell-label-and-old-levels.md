# T1766 — The bell's words aloud, and levels off their record that hide behind a flow

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1766 | The bell's words aloud, and levels off their record that hide behind a flow | IN PROGRESS | — | the pull request; the feeds worker is deployed with the release |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 and 23.

| ref | what was wrong | fix |
|---|---|---|
| r30-bell-2 | a screen reader said "1 unread in-season notice" when only the app's data was updated | it says "1 unread notification", or "3 unread notifications" |
| r2-alerts-3, the rest of it (T1694) | a gauge whose level is on another zero than its record was missed when its newest row had a flow and no level (07FB002, 07FD001), so an alert against past years could still be worked out from it | the feed looks at the newest row that has a level, if that level is still current |

## Owner

- [x] 2026-12-24 — Is the bell's label a bug, with the new words "1 unread notification"? Yes on the All findings page, with no note.

## Notes

- A level older than the reading limit is left out of the index for its age (T1684), so it is not named as off its record.
- An index entry written by the worker before T1684 is judged as before, until its gauge reports again.

## Test on the Mac

None.
