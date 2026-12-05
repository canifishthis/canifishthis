# T1417 — iOS: the Info map's numbered badges read "min-max" instead of their numbers

Status: OPEN — filed 2026-12-04 from tester feedback (iOS, 0.11 MapLibre build); for 0.12.0 (T1411); not started

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1417 | iOS: the Info map's numbered badges read "min-max" instead of their numbers | OPEN | — | reproduce on iOS, fix, prove on both engines |

Source: owner 2026-12-04: "I got sent feedback on iOS from a tester on current 0.11 maplibre build. Not sure how to
reproduce but this is an issue in the markers where it says min max. Add as a ticket for 0.12". Screenshot:
`T1417-files/ios-min-max-badges.jpg` (Mamquam River → Info, satellite on).

## What the tester saw
- Info → the river's small map: two badges show the literal words "min-max" across an empty circle, where the
  "Along the river" numbers should be. Badge 3 is right. A stray "2-7" label stands under the line near badge 3, but
  the list holds only rows 1-3.
- The list under the map is right: 1 Dam 6.3 km, 2 Mamquam Falls 6.5 km, 3 Lower Mamquam Dam 10.3 km.

## Lead (unproven)
- The badges cluster (`NUMBER_CLUSTER`, `app/packages/map/src/info-marks.ts:56`) with
  `STREAM_MARK_CLUSTER_PROPERTIES = { lo: ["min", ["get","n"]], hi: ["max", ["get","n"]] }`
  (`app/packages/core/src/infoMap.ts:115`). The label is `streamMarkClusterText()` ("lo–hi").
- "min-max" reads as `lo` = "min" and `hi` = "max": the iOS native side seems to take the operator names as values.
  Suspects:
  - the clusterProperties shape on @maplibre/maplibre-react-native iOS;
  - the bridge flattening the arrays.
- "2-7" may be a cluster whose `lo` / `hi` came out wrong in the same way.
- Android and web are not known to show it. The access marks cluster the same way (`ACCESS_CLUSTER`), so check them too.
- Mapbox (0.12's phone engine) passes the same clusterProperties (`native/mapbox/View.tsx:231`), so it must be checked
  on iOS too.

## What done looks like
- Reproduce it on an iOS simulator (MapLibre build, then the Mapbox build) on a water whose marks cluster, e.g. the
  Mamquam at the Info map's first zoom.
- Every badge shows its number or its run ("4–5"), and an empty badge is never drawn. Same on Android and web.
- A test that would have caught it: the cluster properties in the shape both native SDKs accept (and the access
  clusters, if hit).
- Pictures before / after on iOS. Proof on both engines (owner rule: UI changes reach MapLibre too). Mapbox only on
  the rules in T1411 (no new monthly users).

## Owner
