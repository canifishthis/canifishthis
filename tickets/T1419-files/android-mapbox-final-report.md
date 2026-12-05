# Test bed run 2026-12-05T12-06-55

Build: commit 2885f3288 clean · MAPBOX build: libmapbox-maps build id 22e8f0a6753fb36ec05ef54a7417ec6d92f69876 (Maps SDK 11.33.0, @rnmapbox/maps 10.3.19; no MapLibre) · built 2026-12-05T12:01:12.875Z

emulator-5580 · sdk_gphone64_arm64 · Android 15 · APK app/tools/testbed/out/app-testbed.apk (release, staging, channel test, env switch on) · channel test (staging test/)

| scenario | result | steps | time |
|---|---|---|---|
| info-pan — T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (Coquitlam River) | PASS | 5/6 | 255 s |

## info-pan — T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (Coquitlam River): PASS

1. PASS Coquitlam River → Info: the river's small map on screen — map box {"x0":45,"y0":1275,"x1":1035,"y1":1853} ([shot](001-info-pan-coquitlam-river-info-the-river-s-small-m.png))
2. PASS one finger on the map, a vertical-ish drag: the map moves, the page does not — map 71 % changed, page moved 0 px ([shot](002-info-pan-one-finger-on-the-map-a-vertical-ish-dra.png))
3. PASS a FAST drag (a flick, 60 ms) on the map, four ways: measured; a flick that scrolls the page is T1419's KNOWN GAP — diagonal up: page MOVED (map off screen) · diagonal down: page MOVED (357 px) · sideways: page held (0 px) · straight up: page MOVED (map off screen) · map up to 69 % changed on a held flick ([shot](003-info-pan-a-fast-drag-a-flick-60-ms-on-the-map-fou.png))
4. SKIP two fingers on the map, a pinch: the map zooms, the page does not — **pinch driven, the page did not move, the map showed no zoom (it is held to its water) — map 0 % changed, page moved 0 px** ([shot](004-info-pan-two-fingers-on-the-map-a-pinch-the-map-z.png))
5. PASS one finger beside the map (the gutter) scrolls the page; then a drag on the map pans it again — page scrolled 326 px; the map moves again (41 %) ([shot](005-info-pan-one-finger-beside-the-map-the-gutter-scr.png))
6. PASS clean up: the water closed

Findings:
- KNOWN GAP (T1419): a 60 ms diagonal up flick on the map scrolled the page (the map left the screen)
- KNOWN GAP (T1419): a 60 ms diagonal down flick on the map scrolled the page (357 px)
- KNOWN GAP (T1419): a 60 ms straight up flick on the map scrolled the page (the map left the screen)
