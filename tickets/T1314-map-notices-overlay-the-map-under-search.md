# T1314 — Map notices sit over the map under the search bar, and never resize the map
Status: IN PROGRESS — branch fix/T1342-app-polish (wt-polish), left (Claude): second review, merge, then the 0.11.0 APK check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1314 | Map notices sit over the map under the search bar, and never resize the map | IN PROGRESS | 8ac22bc49 | second review, merge, the APK check |

Owner 2026-11-29 (Play Internal build 45): "The banner for run timing out of date is above search which makes the make resize. It should be a banner more in the view under search and in a location users see easier more as a overlay to map..."
Work: 1. list every notice drawn above the search bar today (run timing out of date / could not load, slow connection, the others) and which of them push the map down. 2. one place for them: an overlay on the map under the search bar, easy to see, that takes no layout height, so the map never resizes or jumps when one comes or goes; 2 to 4 places with pictures to the owner (map layout rule, T367: top = search + day). 3. two notices at once, the three themes, a screen reader announcement, and a notice that can be dismissed or not, each decided.
Acceptance: the map's size is the same with and without a notice, pinned by a test; the run-timing notice shows under the search bar on phone and desktop.
Depends: none. Size: S. Owner: picks the place. Default: n/a.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Owner 2026-11-30: option A. `MapNotices` (shell/MapNotices.tsx): run-timing, pair and slow-line notices are an overlay under the search bar on the Map, Conditions and Runs tabs; a water page keeps them as a row. Not decided or done: dismiss, a screen-reader announcement change, the three themes' look: check on the phone.
