# T2043 — What's new: every old version has its date, and no line is for developers

Status: IN PROGRESS — branch fix/T2043-update-words-and-page

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2043 | What's new: old versions dated, no developer line | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-26 (r112-never-1).

| what was wrong | fix |
|---|---|
| versions 0.8.4, 0.8.3, 0.8.2, 0.8.1, 0.8.0 and 0.1.0 said "Coming next", under newer versions | the day each was cut, from git and docs/play-production-access/releases.md |
| 0.7.11 told Android readers "code shrinker (R8) on for this build; also carries T737, T747, T750" | the line is gone; a test refuses a ticket number in any note, and an old version with no date |

## Owner

- [x] 2026-12-26 — "Yes, fix all 4" (round 112); isbug-r112-never-1: "Old versions have their date, and the line for developers is gone."

## Test on the Mac

None.
