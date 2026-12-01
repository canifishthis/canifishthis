# T1305 — Water card Map tab: the part's end labels are cut off when it opens
Status: IN PROGRESS — branch fix/T1342-app-polish (wt-polish), left (Claude): second review, merge, then the 0.11.0 APK check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1305 | Water card Map tab: the part's end labels are cut off when it opens | IN PROGRESS | d3111ffd2 | second review, merge, the APK check |

Owner 2026-11-29, his phone on staging (0.10.0, Chehalis River, Map tab, lowest part), for the next release: "Opening map on chehalis section has labels hidden by default at the zoom amount".
Seen in his screenshot, not yet reproduced by an agent: the map opens with the part filling the frame top to bottom, so both end labels ("... downstream Chehalis Lk", "Flows into Harrison River") are cut by the top and bottom edges.
Work: the opening fit of a part includes its end labels' boxes (or pads by the label height), at phone and desktop widths, for north-south and east-west parts; the same for "Whole river" and the Upstream / Downstream steps; a label too long to fit wraps or moves inside the frame, never cut by the edge.
Acceptance: on Chehalis River's lowest part at phone width both end labels are whole on open with no pan or zoom; a test pins that the fit includes the label boxes.
Depends: none. Size: S. Owner: no. Default: n/a.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Built: `withLabelRoom` widens the part's fit box (25% of its height above and below, 12.5% at the sides) while its ends are named; pinned in `waterMap.test.ts`. Chehalis lowest part at phone width: check on the device.
