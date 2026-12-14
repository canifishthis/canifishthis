# T1570 — Facts map: grey out the other waters like Conditions/Map; a lake shows its chart, a stream its runs

Status: IN PROGRESS — owner picked 2026-12-14; built on both engines, Pixel proof PASS; left (Claude): the PR and its merge — rc.3

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1570 | Facts map: focus style (others grey), lake → chart, stream → salmon/steelhead run | IN PROGRESS | 5fd72bb6b | the PR and its merge |

Source: owner 2026-12-14, screenshot of Chehalis River, Facts tab: "The color of the streams in facts card map are the
same as the map you clicked off up but instead it should be like condition or map tab where it greys out the other
items and always shows the chart if a lake. Then if a stream shows the salmon/steelhead run." and "Also it shows colored
streams in the map like I mentioned above". The Facts map (T1506: the browse map seen through a window) keeps the browse
colouring (yellow/blue/pink waters around), not the focused look of the Conditions and Map tabs.

## Work
The Facts map uses the focused look: this water drawn, the other waters greyed, as the Conditions and Map tabs do.
A lake: the chart is always on. A stream: the salmon / steelhead run (how far fish swim up; the "Along the river"
list's places) is shown. Check the reading of "chart" for a lake with the owner in the options (depth chart is the
reading taken here). ui-change skill; options built in the app; owner picks (34d). Phone and web. Keep T1506's
one-map rule (opens fast, keeps its place on Back).

## Owner
- [x] 2026-12-14 — owner picked "A: grey others (Recommended)" for the Facts map's look, and accepted the reading as asked:
  a lake's chart is its depth tint and depth lines, always on; a stream shows its reach line (how far salmon and steelhead
  swim up), the key words and the "Along the river" numbers. The month-by-month Runs colouring is NOT in the card.
