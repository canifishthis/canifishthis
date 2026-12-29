# T2126 — search with "lake" after the name, the picked day's mark, "-0.0 °C", links to a water that is gone

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2126 | search with "lake" after the name, the picked day's mark, "-0.0 °C", links to a water that is gone | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt n4-3, n6-2, n7-1, n7-2 and n6-1 (cards `hunt2-search-lake`, `hunt2-small-words`, `hunt2-gone-link`), owner's yes 2026-12-29.

1. 114 lakes whose name on the map has no kind word (Churchill, Leonard) were not found with "lake" typed after it. They are, above another
   lake that only once had that name.
2. Double quotes in a name count for nothing in search ("diana creek" finds “Diana” Creek, on the Kloiya River). Maydoe Lake, East Fork White
   River and North Fork White River, as the book prints them, are found.
3. The picked day's line on the river chart stands at noon in B.C., not at noon of the phone's own clock.
4. A gauge's water of -0.04 °C reads "0.0 °C".
5. A website link to a water that is gone: the site sends one that is now part of another water (35 Okanagan oxbows) to that water's page,
   by the release's own `item_alias`; for the rest the phone says "The app does not have this water" and no longer offers Try again.

n7-3 (a December visit named after HYDAT in January) was already mended with T2116's day source (`fed`).
