# T1993 — "Add an alert" finds the names that the main search finds

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1993 | "Add an alert" finds the names that the main search finds | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r80-twin-4).

| what was wrong | fix |
|---|---|
| the search of "Add an alert" looked for the exact letters: "st marys river", "chiliwack river" and "cowichan lk" said "No gauge by that name or number." | core `gaugeSearch`: the gauges that hold every word typed come first, as before; after them those that the main search's own code (`queryIndex`) finds in the gauge names |

Left as it is: "ft" for "fort" ("ft nelson river"). The main search has no such rule for a name either.

## Owner

- [x] 2026-12-25 — r80-twin-4, "“Add an alert” uses the name rules of the main search." Yes.

## Test on the Mac

None before the merge.
