# T1943 — The calendar does not say the rules are for one calendar year when they end in March

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1943 | The calendar does not say the rules are for one calendar year when they end in March | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 49, `r49-newyear-1` (2026-12-24), read in the code and on the public app with the clock at January 1.

## The bug
From January 1 to March 31, 2027 the calendar said under January "You can choose only days in 2027. The regulations here are for
one calendar year.", and under March "These regulations end on March 31." The two notes deny each other.

## Built
- `dayPicker.ts` `monthEdges`: when the regulations state their last day, January says "You cannot choose days before January 1,
  2027." Before, it said so only while that last day was in the next year.
- Not changed: a release with no last day still says "The regulations here are for one calendar year."
- No data build is needed.

## Owner
- [x] 2026-12-24 — isbug-r49-newyear-1: yes. The words on his card: "You cannot choose days before January 1, 2027."
