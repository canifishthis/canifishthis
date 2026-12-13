# T1423 — Tapping Parking asks which map app to open, and can remember a default

Status: IN REVIEW — owner: see ## Owner (check on rc.3: Directions opens the phone's own list of map apps); option C merged #604 #621 #630 #632 #640 #645

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1423 | Tapping Parking asks which map app to open, and can remember a default | IN REVIEW | `a2a6d5b1f` | owner: Directions on a phone with two map apps (rc.3) |

Source: owner 2026-12-05: "add ticket to have a menu come up when clicking on parking that lets users choose which map
app they want to open or set default."

## Today
- A spot's "Parking" (the spot page; `parkingLabel` "Directions to the parking, in your maps app",
  `app/packages/core/src/spotPageWords.ts:20`) calls `openDirections` (`app/packages/ui-native/src/openLink.ts:44`).
  That opens `directionsUrl` (`app/packages/core/src/spotWords.ts:220`): Apple Maps on an iPhone, Google Maps
  everywhere else. The user is never asked.

## What done looks like
- Tapping Parking (and any other "Directions" in the app) opens a short menu of the map apps on this phone:
  - iPhone: Apple Maps, Google Maps, Waze (if installed);
  - Android: Google Maps, Waze, and others that take a `geo:` link, or the system's "Open with";
  - web: Google Maps, Apple Maps.
  Each item says the app's name. Choose one and it opens with directions to the parking.
- "Always use this app" sets the default; after that a tap goes straight there. Settings shows the default and can
  change or clear it. If the saved app is gone, the menu shows again.
- Only apps that can open: iOS needs the URL schemes in `LSApplicationQueriesSchemes` to test for Google Maps / Waze
  (`comgooglemaps://`, `waze://`); Android needs `<queries>` entries. Record each one added (owner rule: a
  well-established package over hand-rolled code, if one fits, e.g. a maintained "open in maps" library).
- Words plain for ESL readers (owner rule), readable at the largest text (T1418).
- A proposal first: the menu as a sheet vs the system action sheet, and where "Always use this app" sits. Show it as
  pictures, whole options. Build through the `ui` agent.
- Tests: the URL per app and OS (lat/lon order, encoding), the default saved and cleared, a missing app falls back to
  the menu. Proof on Android and iPhone.

## Proposal (2026-12-05, web app pictures; nothing built)
- `T1423-files/parking-proposal.md`: three whole options, the packages, the iOS schemes and Android queries, what is
  not verified, and the question for the owner (after the 2026-12-05 review). Pictures (the web app drawing the
  phone's screen; Spots are phone-only): `T1423-files/parking-proposal.png` and `parking-proposal-c.png` (what a tap
  shows), `parking-proposal-settings.png` (the default in Settings).
- A (recommended): our own menu, an "Always use this app" switch above the list. B: our menu, then "Just this time" /
  "Always". C: the phone's own menu (iPhone action sheet, Android "Open with"). A and B end with "Another map app" on
  Android (a `geo:` link). All: Settings, Directions, "Maps app"; a removed app falls back to "Ask each time".
- Package for A and B: `react-native-map-link` (MIT, plain JavaScript), without its config plugin (it hides Google
  Maps on Android 11+); a local `plugins/with-map-queries.js` instead.
- Next: the owner's pick (his step), then build through the `ui` agent; phone pictures after the pick.

## Owner
- [x] 2026-12-05 — the Parking menu, from `T1423-files/parking-proposal*.png` (A Our menu, Always switch; B Our menu,
  then Once or Always; C The phone's own menu) → "Use A again the webapp should not have it so In terms of dev. Also
  back to the satellite corridor web app is maplibra not mapbox and esri still. Only one still esri. Also for A here
  make sure it is bruttalist. Also why not just C own menu?" — first A, brutalist; no Parking menu on the web app.
- [x] 2026-12-05 — asked again with the reasons (C: Android opens the map app on a pin, not directions, and keeps its
  own "Always" that our Settings cannot show or clear; the iPhone menu has no "Always"; C is cheaper, S-M, and lists
  every map app): keep A or switch to C → "Switch to C". The pick is C, the phone's own menu; still no Parking menu
  on the web app.
- [x] 2026-12-05 — "Make sure web only gets the features it is supposed to get too. Like remove corridors from web and
  spot stuff etc. but testing in maplibre for those first is good before using mapbox engine." Spots are phone-only:
  the web gets no Parking menu and nothing new (`directions.web.ts` is today's link, tested unchanged); no web
  pictures. Phone proof order: MapLibre Android, MapLibre iPhone, then Mapbox.
- [x] 2026-12-06 — the privacy page and Play listing words for Parking ("Directions opens the map app you choose
  from the phone's own list.") → "A: All three as written" (asked with two other sets of words): approved as built.
- [ ] 2026-12-13 — Check on rc.3: tap Directions on a spot (or Parking). The phone's own list of map apps should open, and the app you pick should open at the spot. No test phone had two map apps, so only yours can show it.

## Built (C, 2026-12-05)
- Native `directions.native.ts` (+ `.web.ts`, `.d.ts`): iPhone `ActionSheetIOS` with only the apps `canOpenURL` says can
  open (one app opens at once; none opens Apple Maps' web link); Android a `geo:` link (system "Open with").
  Core `spotWords.ts`: `DIRECTIONS_WORDS`, `IOS_MAP_APPS`, `iosDirectionsUrl`, `androidGeoUrl`, `iosMenu`.
- ONE table, `packages/core/src/mapApps.json` (name, scheme, link template per app; the Android `geo` link): read by core
  (menu and links), `app.config.js` (iPhone `LSApplicationQueriesSchemes`: maps because Apple Maps may be deleted,
  comgooglemaps, waze, to list them in the sheet), `plugins/with-map-queries.js` (Android `<queries>`) and the tests.
- Package: none. `ActionSheetIOS` is built into React Native; the one map-link library draws its own sheet on Android,
  so it does not give the system menu C asks for. No `app/deps.md` line.
- Owner 12-05 on this PR: Parking and the whole spot screen leave the web; the web keeps the "Get the app" notice.
  `directions.web.ts` and core `directionsUrl` are deleted. ONE switch by file: `spotParts.native.ts` (the real
  SpotsScreen, AddSpot, SpotHost) / `spotParts.web.tsx` (the notice in all three places) / `.d.ts`; `later.ts` and
  Shell read only that module; the `webSpotsNotice()` flag and its check-platform allowance are gone. Store shots: the
  store-shots web build (EXPO_PUBLIC_STORE_SHOTS=1) resolves `spotParts.native.ts` in `apps/mobile/metro.config.js`
  (bundle time, no flag); vitest aliases `spotParts` to the native file. `tools/spots-off-web.test.ts` walks the web
  import graph and fails if SpotHost, SpotsScreen, AddSpot, SpotPage or `directions` reach it. Picture:
  `T1423-files/web-spots-tab.png` (Spots tab, store notice kept). The privacy page's Directions sentence now says
  the phone shows its own list (a changed public sentence: for the owner's eye).
- Review fixes (PR #632): the store-shots resolver is `apps/mobile/spot-parts.js` with `tools/spot-parts.test.ts`; the web
  graph test now forbids every file under `spot/` and `add/` (the `@app/*` data layer Shell imports on the web is data,
  not screens); no map app on an iPhone is reported (W46) before Apple Maps' web link is tried; a `geo:` link no Android
  app answers is reported and shown by `openLink` as "Could not open directions in a maps app." (`linkFailedLine`);
  the Play listing line is plain; web and native bundles built with the JSON import (heavy.sh): both parse it.
- Mapbox phone proof (scenario `parking-menu`, Android `n1_pixel_mapbox`, iPhone `n1_iphone_mapbox`, reinstall only):
  pictures `T1423-files/parking-android-mapbox-*.png` and `parking-ios-mapbox-*.png`. Each device holds ONE map app that
  answers (Android: Google Maps for `geo:`; the simulator: Apple Maps), so each opened it at once and NO list was drawn.
  The iPhone action sheet and Android's "Open with" list with two or more apps are not seen on a device.
