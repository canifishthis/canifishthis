# T1481 — UI sweep, 2026-12-09: screens walked

App: 0.12.0 batch 4 (6decf7a74, build 50), data r-cb33c6f1a341. Pictures stay in the sweep chat's scratch; each find's
picture is in its ticket's files. "pass" = no real break (text out of its box, overlap, cut word, under the notch /
home bar / keyboard, a sheet that can't reach its end, a too-small tap target); taste is not a find.

Devices: web (Chromium) at 1280×800, 900, 390, 360, 320×568, light + dark; Android n1_pixel_b (Pixel, 1080×2400) at
normal size and font 2.0 + display size large (~327 dp wide), light + dark, online + offline (Wi-Fi off); iOS
n1_iphone_mapbox (simulator) at large (default) and accessibility-XXXL, light + dark, online + "Simulate offline".

## Finds

| ticket | where | what |
|---|---|---|
| T1483 | web 320×568 | a water's Map tab shrinks to a ~60 px strip; scale, credits, buttons pile up |
| T1484 | web ≤360, Android normal | the "Flows into …" mouth tag is cut at the map's edge / sits on the scale bar |
| T1485 | web 390 / 320 | More: the "Refresh data" line runs to the screen's edge (cut with … at 320) |
| T1486 | Android font 2.0 | the tour card's step count is cut to "..": "FIND A WATER · .. Skip" |
| T1487 | Android font 2.0 | the gauge card's name breaks mid-word ("Coquitla / m River / at Port C / oquitlam") |
| T1488 | Android font 2.0 | a water's Map tab: the map credits wrap over the middle of the map |
| T1489 | Android font 2.0 (owner) | the land tags take the top of the water page; owner's idea: fold into one tag |
| T1491 | Android + iOS normal | the Facts tab's map key shows only coloured lines, no words |
| (T1480) | web 320 offline, Android + iOS Layers | "NEEDS A CONNECTION" / "NONE SAVED" spill on the Layers cards: T1480's, not refiled |
| (T1470) | Android offline | the offline banner over the day chip: T1470's, not refiled |

## Screens

| screen | web | Android | iOS |
|---|---|---|---|
| map: top bar, day chip, rail, scale, tab bar | pass | pass | pass |
| map key (Rules) | pass | pass | pass |
| salmon map + key | pass | pass | pass |
| Conditions map + key | pass | pass | pass |
| Facts map + key | pass | find T1491 (no words) | find T1491 (no words) |
| Layers sheet online | pass | (T1480) | (T1480) |
| Layers sheet offline | (T1480, 320) | (T1480) | pass |
| search: open, query, results, picked row | pass | pass | pass (normal size; failed for the tool at AX-XXXL) |
| day picker | pass | pass | pass |
| first run: notice, units, tour | pass | find T1486 (font 2.0) | not walked (kept device, done before) |
| water Rules tab (+ sheets: gear, licence, date) | pass | find T1489 (font 2.0, owner) | pass (normal size) |
| water Conditions tab, gauge card, gauge page | pass | find T1487 (font 2.0) | pass (normal size) |
| water Facts tab | pass | pass | pass (normal size) |
| water Map tab | find T1483 (320×568), T1484 (≤360) | find T1484 (normal), T1488 (font 2.0) | pass (normal size) |
| offline: map + banner | pass | (T1470) | pass ("Simulate offline") |
| offline: water page (Rules, Conditions, Map) | pass | find T1484 (Map) | pass |
| Spots, add page | pass (web has no Spots on ship) | pass | pass |
| More | find T1485 (390 / 320) | pass | pass |
| More: settings, notifications, offline maps | pass | pass | pass |
| More: help, glossary, sources, about | pass | pass (help not read at font 2.0, seen dark) | pass (about) |
| More: report a problem | pass | pass | pass |

Not walked: iOS water pages at accessibility-XXXL (the test tool's search, and opening a water then raising the size,
both failed to land on the page); Android's largest walk covers those screens at font 2.0. iOS first-run screens (the
kept simulator is past them). One iOS picture showed the home screen after Vedder's Conditions tab while offline (no
crash report, the app's log just stops); the dark pass did the same steps cleanly, so it is not filed.

Test-tool note (not a UI find): the testbed's `dismiss-first-run` flow does not know 0.12.0's units step ("Choose your
units", Continue), so `install` on a clean Android stops there; the sweep's scratch scenario closed it itself.
