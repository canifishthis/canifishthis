# T1549 — Download keeps the save window open and shows a progress bar

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1549 | After Download the save window stays (no jump back to the map view) and a bar shows the download going | OPEN | — | build; bar look is a proposal (AGENTS 34d) |

Source: owner 2026-12-13 ~02:30 UTC (rc.2, internal), verbatim: "also when you click download it currently goes back to map
view. but it should stay on the download page and show a bar showing the download happening. so user gets proper feedback."

What is wrong: Download in the satellite save window (`ui-native/src/corridors/useCorridorSave.native.tsx`) closes the window
and returns to the map; the only sign of the download is the grey pending ring (`corridor-pending`) and More > Offline maps.

What to build: the window stays after Download and shows the download's progress (the engine's pack progress: bytes or
resources done of the estimate), then a done state, then closes on the reader's own Close/Done. Cancel during the download
stops it. Failed: says so and reports (W46). Words and the bar's look are a proposal (2-4 options built in the app, phone;
shared parts only: is there a progress bar part? if not, file it with T1395).

Proof: kept devices, a real download (light, dark, text 1.3), offline after it, and a failed one (airplane mode mid-download).
