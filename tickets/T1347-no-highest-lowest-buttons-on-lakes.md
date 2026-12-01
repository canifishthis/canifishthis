# T1347 — Map tab: hide "Highest" / "Lowest part" buttons on a lake

Status: IN PROGRESS — branch fix/T1342-app-polish (wt-polish), left (Claude): second review, merge, then the 0.11.0 APK check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1347 | Map tab: hide "Highest" / "Lowest part" buttons on a lake | IN PROGRESS | 61e0d692b | second review, merge, the APK check |

Source: owner 2026-11-30: "the map tab still has the buttons Highest and lowest part but on a lake like this that makes no sense."
Seen: Map tab, https://canifishthis.ca/water/hart-lake-fort-st-james (a lake), desktop web.
## Work
1. Reproduce (web + app). 2. Show those buttons only on running water with an up/down direction; hide them on lakes.
## Acceptance
Shots: lake without the buttons, a river with them.
Depends: none. Size: S. Owner: no.

Re-filed 2026-11-30: written as T1339 in the 02:45 intake, never committed; that number went to another ticket.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Built: `waterMapView` carries `steps`; false on a lake or wetland with no part to step to or into (a river and a split lake keep them). Test in `waterMap.test.ts`.
