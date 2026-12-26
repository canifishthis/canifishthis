# T1946 — Fish names stay whole at 200 % page zoom

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1946 | Fish names stay whole at 200 % page zoom | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 52, `r52-others-1` and `r52-others-2` (2026-12-24), live, in a phone's browser from 175 % zoom.

## The bug
At 200 % zoom a phone's window is 180 to 215 px wide. On Rules a fish's name broke into single letters beside its limit; on Facts the
"last seen" year was printed over the name.

## Built
- `NameValue.tsx`, one shared part for both lists: the name keeps the room of its longest word, and a value with no room beside it goes under it.
- In a window under 280 px the fish picture is 44 px (64 before), and the salmon, trout and possession rows put their value under the name.
- At 320 and 390 px the rows look as before. No data build is needed.

## Owner
- [x] 2026-12-24 — isbug-r52-others-1 and isbug-r52-others-2: yes, both are bugs.
