# T1484 — The "Flows into …" tag is cut at the map's edge and sits on the scale bar at phone width

Status: IN PROGRESS — left (Claude): iPhone picture of the Flows-into tag, on rc.3; Android pictures are in the ticket; merged #726 #852

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1484 | The "Flows into …" tag is cut at the map's edge and sits on the scale bar at phone width | IN PROGRESS | 066f56e75, 57a654ce5 | Claude: iPhone picture of the Flows-into tag, on rc.3; Android pictures are in the ticket |

Source: T1481 UI sweep, 2026-12-09, web app at 360 and 320 wide (`T1484-files/web-360-mouth-tag-cut.png`). Vedder
River's Map tab: the "Flows into Sumas River" mouth tag runs off the map's left edge and draws over the scale bar.
Fine at 1280. Android (n1_pixel_b, 0.12.0 batch 4, normal text size) shows it too: on Vedder River's Map tab the
tag draws over the "2 km" scale (`T1484-files/android-vedder-map-tag-on-scale.jpg`); at font 2.0 Coquitlam River's
"Flows into the tidal Fraser River" tag is cut at the map's bottom edge.

## Owner
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)

## Work
Keep the mouth tag inside the map (clamp it to the map's edges, or fit the view so the mouth is not at the edge) and
clear of the scale, on the web and the phone map. Size: S.

## Result (0.12.1 lane B)
`labelAnchors` takes a room (the map's height and the scale bar's box from `scaleAt` / `scaleFoot`, `labelRoom.ts`): a label whose box the map's top or bottom would
cut, or that would stand on the scale, hangs on its ring's other side when that is better; two end labels never meet. Both maps (web `markers.ts`, phone
`useMarkAnchors.ts`); `WaterMapView.tsx` is untouched. Pictures: `T1484-files/after-web-360-short.jpg`, `after-web-1280.jpg`, `after-android-tag-t1.jpg`, `after-android-tag-t2.0.jpg`. Open: when the mouth sits at the very top-left (short phone map) the ring itself still lies on the scale label; moving the ring needs the
opening fit (`WaterMapView`, PR #846).
