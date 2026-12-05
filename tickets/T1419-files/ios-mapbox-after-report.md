# Test bed run 2026-12-05T09-19-09

Build: not recorded

0598BCC1-8A39-4C3B-985D-C2552C0FD50F · n1_iphone_mapbox · iOS-26-5 · APK app/dist/ios-sim/canifishthis.app (Release, iOS Simulator, staging, env switch on) · channel staging

| scenario | result | steps | time |
|---|---|---|---|
| t1417-ios — T1417: the Info map's badges read their numbers, not min/max | PASS | 1/1 | 427 s |
| info-pan — T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (Coquitlam River) | PASS | 3/3 | 291 s |

## t1417-ios — T1417: the Info map's badges read their numbers, not min/max: PASS

1. PASS Mamquam: search, its page, Info: the badges' words — screenshot T1417-ios-info.png taken; its words hold no min / max, but only the PICTURE shows the badges (36 words read) ([shot](001-t1417-ios-mamquam-search-its-page-info-the-badges-.png))

## info-pan — T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (Coquitlam River): PASS

1. PASS Coquitlam River → Info: the river's small map on screen — map box {"x0":17,"y0":496,"x1":385,"y1":716}, 3.00 px per point ([shot](002-info-pan-coquitlam-river-info-the-river-s-small-m.png))
2. PASS one finger on the map: the map moves, the page does not — map 75 % changed, page moved 0 points ([shot](003-info-pan-one-finger-on-the-map-the-map-moves-the-.png))
3. PASS one finger under the map scrolls the page; then the map pans again — page scrolled 314 points; the map moves again (62 %) ([shot](004-info-pan-one-finger-under-the-map-scrolls-the-pag.png))
