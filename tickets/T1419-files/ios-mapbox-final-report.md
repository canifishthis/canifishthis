# Test bed run 2026-12-05T12-33-46

Build: iOS Simulator MAPBOX build at commit fb7f551db

0598BCC1-8A39-4C3B-985D-C2552C0FD50F · n1_iphone_mapbox · iOS-26-5 · APK app/dist/ios-sim/canifishthis.app (Release, iOS Simulator, staging, env switch on) · channel staging

| scenario | result | steps | time |
|---|---|---|---|
| info-pan — T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (Coquitlam River) | PASS | 4/4 | 353 s |

## info-pan — T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (Coquitlam River): PASS

1. PASS Coquitlam River → Info: the river's small map on screen — map box {"x0":17,"y0":496,"x1":385,"y1":716}, 3.00 px per point ([shot](001-info-pan-coquitlam-river-info-the-river-s-small-m.png))
2. PASS one finger on the map: the map moves, the page does not — map 71 % changed, page moved 0 points ([shot](002-info-pan-one-finger-on-the-map-the-map-moves-the-.png))
3. PASS a FAST drag (a flick, 60 ms) on the map, four ways: measured; a flick that scrolls the page is recorded — diagonal up: page held · diagonal down: page held · sideways: page held · straight up: page held · map up to 73 % changed on a held flick ([shot](003-info-pan-a-fast-drag-a-flick-60-ms-on-the-map-fou.png))
4. PASS one finger under the map scrolls the page; then the map pans again — page scrolled 313 points; the map moves again (31 %) ([shot](004-info-pan-one-finger-under-the-map-scrolls-the-pag.png))
