# T1969 — An alert rings when the number shown is past its line

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1969 | An alert rings when the number shown is past its line | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r70-ring-3).

| what was wrong | fix |
|---|---|
| "Now 2.49 m. That is above your line of 2.49 m.": the check used the exact reading, the words the rounded one (450 of 1,751 notices in the storm of December 23 to 25) | a typed line is compared as the numbers are shown (`isPast`): with a line of 2.49 m it rings at 2.50 m |

## Owner

- [x] 2026-12-25 — r70-ring-3, "The alert rings only when the number that you see is above the line, for example at 2.50 m." Yes.

## Notes

- A level for the day is compared as it is: its notice says no number of the line.
- A line too small to be shown (0.004 m³/s is written "0") is compared as it is, or an alert below it could never ring.
- The point where an alert is ready again (`rearmMargin`, T1962) is not changed.

## Test on the Mac

None before the merge.
