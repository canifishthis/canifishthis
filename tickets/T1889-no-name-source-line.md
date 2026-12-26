# T1889 — No line under a water's name about where the name comes from

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1889 | No line under a water's name about where the name comes from | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 37, `r37-eyes-4` (2026-12-24), live, and his note on it.

## The bug
Under the name of Howl Lake the page said "Name from Project curation (owner decision)". 427 waters said this, and for about 405 it was
not true. 2,846 waters had a line about the source of their name.

## Built
- The line is gone on the water's pages, in search ("also Vedder River" stays, without its source) and on the website's water pages.
- The app no longer reads core's `name_source`. The table stays in the data: apps from before this change read it.
- The credits the licences ask for stay where they are: the Sources page, and the map's credit line.

## Owner
- [x] 2026-12-24 — r37-eyes-4: yes, with the note "Do we need the source even? It seems like it is too much and no one cares"
- [x] 2026-12-24 — q-words-98, "Take the line "Name from ..." off under the names?" → b, "Yes, everywhere": also under the names
  this project made itself. This changes T224 (2026-10-28, a name says where it came from).
