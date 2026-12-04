# T1155 Work 3: MapLibre against Mapbox on the phone app (2026-12-03)

The owner's scope: "this chat is just to see general speed comparison". So speed comes first. Satellite, size and
telemetry get a line each. His own phone, on the Mapbox build from Play internal (build 51): "the internal test build
with mapbox is very fast and feels faster then maplibre".

## How it was measured
- Both builds were made from the engine branch head `b80a5c3d1` (`feat/T1155-mapbox-engine`). They are the same app,
  and only `EXPO_PUBLIC_MAP_ENGINE` differs. MapLibre is `app-testbed.apk`; Mapbox (@rnmapbox/maps 10.3.19, Maps SDK
  11.33.0) is `app-testbed-mapbox.apk`.
- The phone is the arm64 Pixel emulator (API 35, 2.4 GB RAM) on the Mac, with the test bed's scenarios `perf`, `pan`,
  `regs-open`, `mode-switch`, `memory` and `h2h` (`app/tools/testbed/scenarios/h2h.mjs`, branch
  `exp/T1155-head-to-head`). MapLibre ran on `n1_pixel` and Mapbox on its own `n1_pixel_mapbox`.
- Every session ran beside another chat's atlas build (42-65 % memory free), so both engines had the same load. The
  numbers are emulator numbers. They show which engine is faster, but not how a real phone feels.
- MapLibre's first scripted pan ran straight after its first-run data download, so it was not fair. It was run again
  with the data already in place, as Mapbox had it. The table uses the fair runs.

## Speed
| measure | MapLibre | Mapbox | note |
|---|---|---|---|
| cold start: launch → map drawn (10 runs) | median 5.4 s (4.2-7.3) and 6.3 s (5.1-9.6) in two sessions | **median 3.8 s** (3.3-4.3) | Mapbox about 2 s sooner on every run; read off the screen, ±1 s |
| cold start: activity drawn (`am start -W`) | median 356 ms and 736 ms | **median 277 ms** (262-338) | Mapbox steady from run to run |
| scripted pan, 2 × 16 swipes: map frames p50 / p95 / p99 | 16.7 / 18.2-19.8 / 34-51 ms; 17 of 2,222 frames over 50 ms | 16.6-16.7 / 18.6 / 20-33 ms; **3 of 1,689 over 50 ms** | about equal; Mapbox has fewer long frames |
| pan at 3 places, 8 swipes each | 56-58 fps (session 1), 46-47 fps (session 2) | **56.5-58 fps** | MapLibre varied between sessions; Mapbox did not |
| tap a water → hit marker | **45-66 ms** | 322-337 ms | Mapbox has no tap-up event, so the tap waits out the double-tap window |
| tap a water → its rules page | **365-407 ms** | 386-578 ms | the page itself is the same app code |
| switch map mode, tap → painted (median of 3) | **277-402 ms** (Salmon 336) | 286-521 ms (Salmon 452) | Mapbox slower except Rules |
| theme switch (night on/off), paint | **222-254 ms** | 440-489 ms | MapLibre's first switch took 43 s once: a values reload, not the theme |
| whole-province colouring (z4), 3 cold starts | 179 / 533 / 1,085 ms | 409 / 638 / 595 ms | equal within the probe's ±1 s window |
| a region's colouring (z7) | 958 / 296 / 808 ms | 189 / 405 / 389 ms | same |
| memory (PSS): boot / after 10 pans / a water's page | **306 / 327 / 446 MB** | 352 / 341 / 471 MB | Mapbox about 15-45 MB more |
| memory peak in the perf run | 354-366 MB | 378 MB | both under the 400 MB budget |

The test bed's own budgets: MapLibre missed the 4 s cold-start budget on all 20 runs and Mapbox on 2 of 10. Mapbox
missed the 150 ms tap-marker limit on every tap. The emulator results agree with the owner's phone: Mapbox gets to
the map sooner and pans as smoothly or better. It is slower at taps, theme switches and mode switches.

## The rest, one line each
- **Size.** The test-bed APK is 58.6 MB on MapLibre and 72.9 MB on Mapbox (arm64; native libraries stored
  uncompressed). The map's native code per ABI, as installed (and as downloaded, gzipped):

  | ABI | Mapbox | MapLibre |
  |---|---|---|
  | arm64 | 26.0 MB (10.2) | 13.0 MB (4.6) |
  | x86_64 | 28.0 MB (10.5) | 13.6 MB (4.6) |
  | armeabi-v7a | 17.6 MB (8.8) | not built by our pin |
  | x86 | 28.4 MB (10.8) | not built by our pin |

  The Mapbox APK has no libmaplibre.so, so our patched MapLibre build is not used by a Mapbox phone build. It stays
  for the MapLibre build and the switch back.
- **Satellite.** Both builds draw Esri today. Mapbox Satellite was compared to Esri tile for tile from the Mac at ten
  remote rivers. At z15 four rivers show the same Maxar scene (Turnagain, Toodoggone, Muskwa, Klinaklini) and six
  show a different one. Esri gives a date for each scene (2012-2025, some with snow or seams). Mapbox publishes no
  dates and looks like a uniform summer mosaic. Sharpness is about equal.
- **Telemetry.** The engine turns it off at start (`Mapbox.setTelemetryEnabled(false)` in `native/mapbox/setup.ts`).
  The network capture did not see the app's own traffic, so what is still sent was not measured.
- **Corridor download.** Not measured: the app has no corridor download, and the owner said this chat does not build
  one. This is an estimate from Mapbox's published rules: tile packs in zoom bands 0-5, 6-10, 11-14 and 15-16, and at
  most 750 packs per device. For the Dean River's lowest 40.8 km in 11 boxes (±500 m), max zoom 12-14 needs 8 packs (93
  such corridors fit in 750); max zoom 15-16 needs 240 packs (3 fit). Offline is billed as monthly users ("included
  in the regular monthly active user (MAU) billing"); free up to 25,000 a month, then $4.00 per 1,000.

## Not measured, and why
- Real phones, battery, and pinch: the test bed's pinch timing uses a MapLibre-only probe. The owner's phone
  impression stands in for real phones.
- Airplane mode with our layers on Mapbox, and whether our tiles evict the satellite cache: both need Mapbox
  Satellite drawn and kept offline, which the app does not do yet (owner: not this chat).
- What Mapbox sends over the network (see telemetry above).

## Mapbox users
Mapbox counts one user per install. `~/.canifishthis/mapbox-users.tsv` lists 9 users from the emulators (8 before the
guard, plus the one kept test emulator), and the owner's phone on Play internal build 51 is one more. This work made
none: the Mapbox emulator's app was reinstalled with its data kept, so Mapbox's user id file was unchanged. Mapbox's
statistics page has the real count.

## A test-bed hazard found here
`session.sh --build --engine mapbox` with no command ran `install -r` and stopped the emulator in the same second.
The new APK never reached the emulator's disk, and the next boot reported "missing scanned package". The fix for the
test bed: `adb shell sync` before `emu kill`. That fix belongs to whoever owns the test bed.

## Recommendation
1. Go: Mapbox reaches the map about 2 s sooner on every cold start and pans as smoothly or better. The owner's phone
   agrees.
2. Before it replaces MapLibre, fix what got slower: the 330 ms tap marker (Mapbox's double-tap wait) and the slower
   theme and mode repaints (+120-230 ms). Then check once on a mid-range Android and an iPhone.
3. The costs look acceptable: about 13 MB more native code per 64-bit phone (about 6 MB more to download), 15-45 MB
   more memory, and monthly-user billing that is free under 25,000. Keep MapLibre one setting away until the build
   ticket ships.
