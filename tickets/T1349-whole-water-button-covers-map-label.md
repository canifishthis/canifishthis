# T1349 — The whole-water button and the attribution cover the water's label on the map

Status: OPEN — not yet reproduced by an agent.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1349 | The whole-water button and the attribution cover the water's label on the map | OPEN | — | reproduce on gnis:9630 (water page map), then a proposal with shots |

Source: in-app report feca4d76ffd88e5a (staging, 2026-11-29 22:17, `[feature]`, gnis:9630): "At proper zoom the attribution and whole water buttons cover the label which is annoying. Change whole water to fit to zoom button standard and make centering better." Feedback log F59 (R-10).
## Work
1. Reproduce on the water page map of gnis:9630 at the zoom the page opens at: shot of the label under the buttons. 2. Make the whole-water button the same size and look as the zoom buttons, and keep the buttons and attribution off the water's label (framing: `app/packages/ui-native/src/water/WaterMapView.tsx`). 3. Better centring of the water in its frame. Layout rule: memory "Map UI layout rule" (T367). A new look is a proposal (owner picks).
## Acceptance
Before/after shots on gnis:9630 and one other water, phone width: the label is clear, the buttons match the zoom buttons.
Depends: none. Size: S. Owner: picks the look.
