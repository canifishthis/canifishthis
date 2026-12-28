# T1967 — A notice opened on a day it does not cover says its days

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1967 | A notice opened on a day it does not cover says its days | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-25 (r74-plan-1).

| what was wrong | fix |
|---|---|
| with a later day picked, a closure pressed in the bell opened a page that said "Open", with the notice nowhere on it | the page keeps the day and says at its top: "This notice is for July 30 to September 15" |

## Owner

- [x] 2026-12-25 — q-words-119, what should happen when you press such a notice? "Keep the day, and add one line".

## Notes

- The line is there only on the page the bell opened, and goes on a day that has the notice (the notice itself is there). It is not
  there again after a look at the river's Map or Conditions.
- Proposals, not seen by the owner: the year is added when it is not the picked day's year; a notice with no last day says "This notice
  is for July 30 and later"; one with no first day "This notice is for the days until September 15".

## Test on the Mac

None before the merge.
