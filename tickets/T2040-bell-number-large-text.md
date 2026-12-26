# T2040 — The number on the bell can be read with large text

Status: IN PROGRESS — branch fix/T2040-bell-number-large-text

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2040 | The number on the bell can be read with large text | IN PROGRESS | — | merge |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-26 (r106-large-5).

| what was wrong | fix |
|---|---|
| at the phone's largest text the number on the bell grew to 24 px in a circle of 16 px: a black blob | the number grows to 1.3 times and stops, as the app's other labels do, and the circle grows with it |
| the "!" on the refresh button, when an update failed, is drawn the same way (15 px circle) | the same part draws both |

At the normal text size nothing changes.

## Owner

- [x] 2026-12-25 — isbug-r106-large-5: yes, "The number on the bell can be read."

## Test on the Mac

None before the merge. In the phone pass: the bell with a notice, at the largest text size.
