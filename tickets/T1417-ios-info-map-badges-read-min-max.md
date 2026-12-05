# T1417 — iOS: the Info map's numbered badges read "min-max" instead of their numbers

Status: OPEN — filed 2026-12-04 from tester feedback (iOS, 0.11 MapLibre build); for 0.12.0 (T1411); fix written 2026-12-05 (MapLibre native reduce form); reproduced on iOS (tickets/T1417-files/ios-maplibre-before.png); proving on iOS, Android, Mapbox, web

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1417 | iOS: the Info map's numbered badges read "min-max" instead of their numbers | OPEN | — | independent review done 2026-12-05; web not pictured; merge |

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

## Cause (found 2026-12-05)
- iOS MapLibre (`MLRNGeoJSONSource.m`) turns each half of a cluster property into an NSExpression, so the bare operator word
  `"min"` / `"max"` in `["min", ["get","n"]]` became the TEXT "min" / "max"; Android parses a bare string as an operator,
  web too. Fix: native MapLibre gets the whole reduce expression, `[["min", ["accumulated"], ["get","lo"]], ["get","n"]]`
  (`clusterReduceForm`, `info-marks.ts`, used in `native/maplibre/View.tsx`). Core's shorthand stays for web and Mapbox.

## Proof (2026-12-05, Mamquam River, Facts tab; badges read "1-2", "3-5", "6")
- iOS MapLibre: before `T1417-files/ios-maplibre-before.png` ("min-max" twice), after `ios-maplibre-after.png`.
- iOS Mapbox (n1_iphone_mapbox, new one-install simulator): `ios-mapbox.png` reads right with the shorthand, so the Mapbox
  View is unchanged (it decodes the shorthand, RNMBXShapeSource.swift:121-126; covered by this picture alone, no test). The bug was MapLibre iOS's NSExpression parse only.
- Android MapLibre (`android-maplibre-after.png`) and Android Mapbox (`android-mapbox-after.png`): fine with the new / old shape.
- Web: code path untouched (maplibre-gl takes the shorthand); not pictured (the worktree has no tiles).
- The "2-7" on the map is the basemap's management-zone label (Region 2, zone 7: "2-4", "2-8", "2-18" elsewhere), not a cluster.
- Scenarios: `run-ios.mjs t1417-ios`, `run.mjs t1417` (screenshots only; map text is not in the screen's words).

## Open findings
- heavy.sh printed "done rc=0" for a build whose script died of a syntax error (the script was edited mid-run; plain syntax
  errors exit 2, so the rc=0 is not reproduced). Not chased. `fast-fail` now runs `bash -n` over the shell scripts.

## Owner
- [x] 2026-12-05 — an iOS Mapbox simulator for testing: "can create an ios mapbox too" (one install, n1_iphone_mapbox, never erased)
