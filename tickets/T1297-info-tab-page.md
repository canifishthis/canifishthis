# T1297 — The water card's Info tab, a laid-out page

Status: IN PROGRESS — built on feat/T1297-info-tab (local, rides the cut with the tint)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1297 | The water card's Info tab, a laid-out page | IN PROGRESS | — | owner: emulator look at the Info tab (a charted lake, a lake with no chart, a river) |

Owner 2026-11-29: "Wait this feels like it would be really gross to look at on real release." / "We don't want to do any proposal we just want a clean UI/ux that matches current style. ... Also could make stuff collapsible etc. add any info you think a fisher would want." / "I meant a second map like how the gauge pathway has its own map? But this one just shows the single charted water and basemap? ... The map would be at top etc. also we want to make sure we have a really well layed out info style here and should take inspiration in how to lay out data like that from other apps. Still lno proposal I will trust" / "The map should maybe be pinned to top for lakes? Also for streams I don't think we need the map in info. Could revisit later but it is only needed for lakes with charts right now".

Built: a charted lake (its depth lines are drawn) has the gauge page's `MiniMap` pinned at the top of the tab (Depth colouring through the shared style, no saved layer choice written), the facts scroll under it: a key strip, then folding sections Fish runs, Depth chart (deepest charted LINE in metres and feet, survey year, units the chart is numbered in, "Show on map") and About this water (kind, surface area, links to Rules and Conditions). A lake with no chart and a stream have no map and no Depth section. `lake-facts` is now `lakes/2` (deepest line, year, units per lake); `Water.areaHa` reads `item.area_ha`.
## Owner
- [ ] 2026-11-29 — Emulator look at the Info tab: a charted lake (map pinned, scroll), a lake with no chart, a river.
