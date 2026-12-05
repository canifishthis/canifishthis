# Test bed run 2026-12-05T10-20-59

Build: not recorded

E95647E8-3BF3-4E3E-B00A-C2258D2F0894 · iPhone 17 · iOS-26-5 · APK app/dist/ios-sim/canifishthis.app (Release, iOS Simulator, staging, env switch on) · channel staging

| scenario | result | steps | time |
|---|---|---|---|
| info-pan — T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (Coquitlam River) | PASS | 3/3 | 335 s |

## info-pan — T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (Coquitlam River): PASS

1. PASS Coquitlam River → Info: the river's small map on screen — map box {"x0":17,"y0":496,"x1":385,"y1":716}, 3.00 px per point ([shot](001-info-pan-coquitlam-river-info-the-river-s-small-m.png))
2. PASS one finger on the map: the map moves, the page does not — map 80 % changed, page moved 0 points ([shot](002-info-pan-one-finger-on-the-map-the-map-moves-the-.png))
3. PASS one finger under the map scrolls the page; then the map pans again — page scrolled 313 points; the map moves again (61 %) ([shot](003-info-pan-one-finger-under-the-map-scrolls-the-pag.png))
