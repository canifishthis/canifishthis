# T1342 — Conditions card greyed out when the water has no data

Status: OPEN — not built; owner picked "grey, still opens" 2026-12-01 (## Owner); findings below. left (Claude): wire a "conditions have data" fact into the view strip, after T1343's wording

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1342 | Conditions card greyed out when the water has no data | OPEN | — | reproduce on hart-lake-fort-st-james, then grey the card |

Source: owner 2026-11-30: "i clicked this link (https://canifishthis.ca/water/hart-lake-fort-st-james) from google on desktop. it has soem weirdness. first conditions should be greyed out when there is no data there"
Seen: web, desktop, from a Google result; the Conditions card shows at full weight with nothing in it.
## Work
1. Reproduce on the link above (web desktop) and on the app. 2. Grey out the Conditions card (and its tab/entry) when the water has no gauge or other data. 3. Same look on web and app.
## Acceptance
Shots of hart-lake-fort-st-james before/after; a water with a gauge is unchanged.
Depends: T1343 (wording on the card). Size: S. Owner: no.

Re-filed 2026-11-30: written as T1334 in the 02:45 intake, never committed; that number went to another ticket.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Findings 2026-11-30: the strip is `ViewTabs` (Faces.tsx), fed by `waterViews` (useShellNav). The fact "no gauge speaks for this water" is `useSpeaker` / `useSpeakerMeasures` (ui/src/panel/conditions.ts), read only inside `WaterConditions`, so the Rules view, where a visitor lands, cannot grey the tab yet. Needs the speaker read at the Shell for the frame's water, one more load path; waits on T1343's words.
## Owner

- [x] 2026-12-01 — Before -> after (sheet https://claude.ai/artifact/GXco46RMET3ZTHyw4NUCyU): the Conditions tab looks like the others and says "No gauge on this water is close enough in size to speak for it." -> grey but still opens, "No gauge nearby is a good match for this water." (words from T1343). → "A: Grey, still opens (Recommended)" (2026-12-01 10:50 MST). Screen reader: "Conditions, no gauge data".
