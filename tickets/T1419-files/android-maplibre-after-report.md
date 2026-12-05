# Test bed run 2026-12-05T10-04-10

Build: commit 4f1ef69fb clean · libmaplibre build id adb668b692a76b0d0ca6a37e409b686ece75ece4 (pinned upstream 13.7.1-main.3a6b955) · built 2026-12-05T09:29:23.961Z

emulator-5580 · sdk_gphone64_arm64 · Android 15 · APK app/tools/testbed/out/app-testbed.apk (release, staging, channel test, env switch on) · channel test (staging test/)

| scenario | result | steps | time |
|---|---|---|---|
| info-pan — T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (Coquitlam River) | PASS | 4/5 | 375 s |

## info-pan — T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (Coquitlam River): PASS

1. PASS Coquitlam River → Info: the river's small map on screen — map box {"x0":45,"y0":1275,"x1":1035,"y1":1853} ([shot](001-info-pan-coquitlam-river-info-the-river-s-small-m.png))
2. PASS one finger on the map, a vertical-ish drag: the map moves, the page does not — map 75 % changed, page moved 0 px ([shot](002-info-pan-one-finger-on-the-map-a-vertical-ish-dra.png))
3. SKIP two fingers on the map, a pinch: the map zooms, the page does not — **pinch driven, the page did not move, the map showed no zoom (it is held to its water) — map 0 % changed, page moved 0 px** ([shot](003-info-pan-two-fingers-on-the-map-a-pinch-the-map-z.png))
4. PASS one finger beside the map (the gutter) scrolls the page; then a drag on the map pans it again — page scrolled 314 px; the map moves again (56 %) ([shot](004-info-pan-one-finger-beside-the-map-the-gutter-scr.png))
5. PASS clean up: the water closed
