# T1484 — Web: the "Flows into …" tag is cut at the map's edge and sits on the scale bar at phone width

Status: OPEN — 0.12.1 (to ask)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1484 | Web: the "Flows into …" tag is cut at the map's edge and sits on the scale bar at phone width | OPEN | — | all (Claude): the tag whole and clear of the scale |

Source: T1481 UI sweep, 2026-12-09, web app at 360 and 320 wide (`T1484-files/web-360-mouth-tag-cut.png`). Vedder
River's Map tab: the "Flows into Sumas River" mouth tag runs off the map's left edge and draws over the scale bar.
Fine at 1280.

## Owner
- [ ] 2026-12-09 — Fix in 0.12.1?

## Work
Keep the mouth tag inside the map (clamp it to the map's edges, or fit the view so the mouth is not at the edge) and
clear of the scale. Check whether the phone map shows it the same way. Size: S.
