# T1314 — Map notices sit over the map under the search bar, and never resize the map
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1314 | Map notices sit over the map under the search bar, and never resize the map | OPEN | — | next release: place options with pictures to the owner, then build |

Owner 2026-11-29 (Play Internal build 45): "The banner for run timing out of date is above search which makes the make resize. It should be a banner more in the view under search and in a location users see easier more as a overlay to map..."
Work: 1. list every notice drawn above the search bar today (run timing out of date / could not load, slow connection, the others) and which of them push the map down. 2. one place for them: an overlay on the map under the search bar, easy to see, that takes no layout height, so the map never resizes or jumps when one comes or goes; 2 to 4 places with pictures to the owner (map layout rule, T367: top = search + day). 3. two notices at once, the three themes, a screen reader announcement, and a notice that can be dismissed or not, each decided.
Acceptance: the map's size is the same with and without a notice, pinned by a test; the run-timing notice shows under the search bar on phone and desktop.
Depends: none. Size: S. Owner: picks the place. Default: n/a.
