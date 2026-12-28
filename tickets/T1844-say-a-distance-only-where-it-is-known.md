# T1844 — A gauge's distance along the river could be 3 times too long

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1844 | A gauge's distance along the river could be 3 times too long | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt (r21-facts-3), confirmed by the owner on the findings page.

## What was wrong
"about 41 km along the river" stood beside a gauge 11.9 km away. The data does not say where on its reach a gauge stands or a creek joins, and a reach
can be 20 km long, so the sum counted whole reaches that may not be on the way.

## What changes
`alongMetres` adds up what it cannot know (half the spot's reach, the gauge's own reach, each reach entered from another water) and says no distance
when that is over a quarter of the sum, or over 1 km on a short way. On one reach it says "on this water" and no distance. On the staging release of
2026-12-23, of 1,017 gauge lines read at gauges, 201 keep a distance.

## Later
The next data build can store where each gauge stands and each creek joins. Then every line can have its distance again.

## Owner
- [x] 2026-12-23 — Is it a bug that the app says a gauge is much farther along the river than it is? (r21-facts-3) yes
