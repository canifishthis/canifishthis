# T1875 — "Largemouth bass" beside "Smallmouth bass"

Status: IN PROGRESS — built, in the pull request of T1877

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1875 | "Largemouth bass" beside "Smallmouth bass" | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 35, `r35-sheets-2` (2026-12-24), live.

## The bug
Elk Lake said "Bass: no limit" under "Smallmouth bass: 4 a day". Smallmouth is a bass too, so the lines did not agree. Nine
Vancouver Island lakes have it: Elk, Beaver, Shawnigan, Langford, Prospect, Spider, Quennell, Fuller and Westwood.
The book, Region 1, p.13: "Bass: unlimited", and each lake's own row: "Smallmouth bass daily quota = 4".
So "no limit" is right for largemouth bass, and only for it.

## Built
- `grouphead.ts` `rowTitle`: where another stored row holds a fish of the group (`parent`), the row that is left is named by its
  own fish: "Largemouth bass". Everywhere: the list, the fish's page, its sources, the website.
- Trout and char keep the names of the trout table.
- No data build is needed.

## Owner
- [x] 2026-12-24 — r35-sheets-2: yes. The words on his card: “Largemouth bass: no limit”. Note: "Are we sure it isn't unlimited
  for all bass?" Answer: yes for the region's rule, but these lakes' own rows give smallmouth bass 4 a day.
