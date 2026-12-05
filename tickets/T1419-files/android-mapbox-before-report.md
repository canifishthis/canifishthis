# Test bed run 2026-12-05T09-06-11

Build: commit 17a020aee DIRTY (2 path(s)) · MAPBOX build: libmapbox-maps build id 22e8f0a6753fb36ec05ef54a7417ec6d92f69876 (Maps SDK 11.33.0, @rnmapbox/maps 10.3.19; no MapLibre) · built 2026-12-05T09:05:57.096Z

emulator-5580 · sdk_gphone64_arm64 · Android 15 · APK app/tools/testbed/out/app-testbed.apk (release, staging, channel test, env switch on) · channel test (staging test/)

| scenario | result | steps | time |
|---|---|---|---|
| info-pan — T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (Coquitlam River) | FAIL | 3/5 | 122 s |

## info-pan — T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (Coquitlam River): FAIL

1. PASS Coquitlam River → Info: the river's small map on screen — map box {"x0":45,"y0":1275,"x1":1035,"y1":1853} ([shot](001-info-pan-coquitlam-river-info-the-river-s-small-m.png))
2. FAIL one finger on the map, a vertical-ish drag: the map moves, the page does not — **the page scrolled under a drag on the map — map 84 % changed, page moved 361 px** ([shot](002-info-pan-one-finger-on-the-map-a-vertical-ish-dra.png))
   - step defined in app/tools/testbed/scenarios/info-pan.mjs (last changed unknown); app files it reads: none found for the ids/labels it used
3. FAIL two fingers on the map, a pinch: the map zooms, the page does not — **the page scrolled under a pinch on the map — map 0 % changed, page moved 361 px** ([shot](003-info-pan-two-fingers-on-the-map-a-pinch-the-map-z.png))
   - step defined in app/tools/testbed/scenarios/info-pan.mjs (last changed unknown); app files it reads: none found for the ids/labels it used
4. PASS one finger beside the map (the gutter) scrolls the page; then a drag on the map pans it again — page scrolled 686 px; the map moves again (61 %) ([shot](004-info-pan-one-finger-beside-the-map-the-gutter-scr.png))
5. PASS clean up: the water closed
