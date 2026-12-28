# T2044 — Newer data is said until it is in use

Status: IN PROGRESS — branch fix/T2043-update-words-and-page

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2044 | Newer data is said until it is in use | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-26 (r112-never-4).

| what was wrong | fix |
|---|---|
| when a download of new data failed, More said that all data was up to date | More says "Newer data is available" until that data is in use; the refresh button does not say "up to date" |
| the bell said "Last succeeded 1 min ago": the check that answered, though the data was old | while newer data waits, the time is that of the last real update, or "Not updated on this device yet" |

Not covered: after a restart with no connection, the app has not asked the server yet, so it does not know of newer data.

## Owner

- [x] 2026-12-26 — "Yes, fix all 4" (round 112); isbug-r112-never-4: "More says “Newer data is available” until it is in use."

## Test on the Mac

None.
