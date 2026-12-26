# T1999 — An alert that waits for the ice to go says so

Status: IN PROGRESS — branch fix/T1999-alert-waits-for-ice

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1999 | An alert that waits for the ice to go says so | IN PROGRESS | — | merge |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r93-alertform-5).

| what was wrong | fix |
|---|---|
| in ice a gauge reads too high, so an alert on a level for the day waits on purpose (T1845); the form promised a notification, and the list said "Not fired yet" for weeks | the form says it when a level for the day is picked, and the alert's row says it while the gauge is in ice, from the save on |
| the form called an icy reading "already above this" | it leaves that out |

An alert on a number the angler typed still rings in ice, and says nothing of it.

## Owner

- [x] 2026-12-25 — q-words-136: a, "Yes, say it". The words: "Ice can make this gauge read too high. The alert waits until the ice is gone."

## Test on the Mac

None before the merge. The feed says nothing of ice until the new feeds worker is out.
