# T1423 — Tapping Parking: a choice of map app, and a default (the proposal)

Owner 2026-12-05: "add ticket to have a menu come up when clicking on parking that lets users choose which map app they
want to open or set default." Owner 2026-12-05: "make sure the proposals first wave uses webapp. then only latter the
mobile app after we nail it down with webapp first." So every picture is the **web app** at phone size (390 wide);
the phone's own sheets in C are drawn and labelled as drawn. **Nothing is built.** The phone version follows his pick.

Pictures (this folder):
- `parking-proposal.png`: what a Parking tap shows. Today, A (recommended), B, C on iPhone, C on Android, and what every
  option shares.
- `parking-proposal-settings.png`: how Settings shows and clears the default. Today, the new Directions part with no
  default, the line after "Always", a default set, C on Android, and why A.
- The single frames: `parking-spot-{today,A,B,Cios,Candroid,said}.png`, `parking-settings-today.png`,
  `parking-set{Ask,Google,Android}.png`.

How they were made: the real web app (`scripts/app-dev.sh` on free ports 39417 / 39418, `EXPO_PUBLIC_STORE_SHOTS=1` so
the web draws the phone's Spots screens), headless Chrome at 390 × 844, light theme, a seeded spot "Gravel bar" on
the Vedder River with a parking point. The menus are DOM drawn over the real page with the app's tokens
(`themes/light.json`), faces (`type.ts`), the Sheet's chrome (`Sheet.tsx`), `Button` and `SwitchControl` sizes. The
Settings part is a copy of the real Settings section (the Low-bandwidth row) with its words changed. The orange ring is
an annotation (where you tap), not part of the app. Example: a phone with Apple Maps, Google Maps and Waze; the website
lists Google Maps and Apple Maps.

## Today
Parking (`openDirections`, `openLink.ts:44`) opens `directionsUrl` (`spotWords.ts:220`): Apple Maps on an iPhone,
Google Maps everywhere else. No choice, no default, nothing in Settings.

## Shared by every option
- Settings gets a new part, **Directions**: "Maps app" / "The app that opens when you tap Parking." Choices (the
  existing radio chips): **Ask each time** (no default), then only the map apps on this phone. The line under it says
  what Parking does now. Clearing the default = choosing "Ask each time".
- If the saved app is gone from the phone, Parking shows the menu again (the default is kept until he changes it).
- One app on the phone: Parking opens it at once (no menu of one).
- Website: the same menu as A with Google Maps and Apple Maps (both open as web pages). In C too: a browser has no menu
  of its own. Web and phone differ by file (`openDirections.web.ts` / `.native.ts`, rule 34a).
- Any other "Directions" in the app uses the same menu.
- Words: plain, short sentences; every new word goes into core `*_WORDS` with a whole-string test (rule 33).

## A — Our menu, Always switch (recommended)
- A bottom sheet in the app's own look (the `Sheet` every other sheet uses): title "Directions to the parking", "Done",
  "Choose a map app.", one 56-tall row per app (name + ↗, it leaves the app), and under the list an **"Always use this
  app"** switch, off each time the menu opens, with "Then Parking opens this app at once. To change it: More, then
  Settings."
- Tap an app: it opens. With the switch on, it also becomes the default; the spot page then says once, under the
  buttons: "Parking now opens Google Maps. To change it: More, then Settings."
- Cost **M** (sheet S, Settings row S, the app list and URLs per app S-M, tests and phone proof M). Risk **low**.

## B — Our menu, then Once or Always
- The same sheet, but the rows are a choice (radio): pick an app, then **"Just this time"** or **"Always"** (the old
  Android chooser's shape, in the app's look). Same Settings and the same line after "Always".
- Cost **M**. Risk **low**, but every tap on Parking costs two taps, not one.

## C — The phone's own menu
- iPhone: the system action sheet (`ActionSheetIOS`) with our title and message, the apps, Cancel. It has no place for
  "Always": a default is set only in Settings.
- Android: Android's own "Open with" for a `geo:` link (every map app that takes one). Android's own "Just once" /
  "Always": **that "Always" is kept by Android**, outside the app. Settings cannot see or clear it; it can only say
  where (the phone's Settings, Apps, Maps, Open by default).
- Website: A's menu (a browser has no menu of its own).
- Cost **S-M**. Risk **medium**: it looks unlike the rest of the app; three different menus on three platforms; on
  Android a default can sit where the app cannot show it, against "Settings shows the default and can clear it".

## Recommendation: A
One tap opens an app, as today; "Always" is in plain sight next to the choice but stays off unless turned on, so nobody
sets a default by accident. One menu, one set of words and one Settings row on the website, iPhone and Android, in the
app's own look (big rows, square corners, the same sheet as every other choice). B costs a second tap every time. C
looks unlike the app, and on Android its default can hide outside the app.

## Packages (owner rule: a well-established package over hand-rolled code)
Measured 2026-12-05 from the npm registry (weekly downloads = the week to 2026-12-03).

| package | used for | weekly downloads | last release | licence |
|---|---|---|---|---|
| `react-native-map-link` | A, B: `getApps()` lists the map apps on the phone, each with its own `open()` (the URL per app: Apple Maps, Google Maps, Waze, and about 25 more); C on iPhone: `showLocation()` is the system action sheet | 108,054 | 3.15.0, 2026-11-02 | MIT |
| `@expo/react-native-action-sheet` | considered for C; its Android and web sheet is its own JavaScript sheet, not the phone's, so it does not give "the phone's own menu" | 513,478 | 4.1.1, 2025-02-25 | MIT |
| `react-native-open-maps` | not used: last release 2023 | 26,502 | 0.4.3, 2023-07-17 | MIT |
| `react-native-launch-navigator` | not used: last release 2022 | 3,020 | 1.0.9, 2022-12-02 | MIT |

`react-native-map-link` is plain JavaScript (React Native's `Linking` only, no native code, no dependencies), so it
needs no R8 keep rule and no native build change. Its `appsWhiteList: ["apple-maps", "google-maps", "waze"]` keeps the
list to the apps we name; its words (`dialogTitle`, app names) are passed in from core. It is for the phone only: on
the web its `canOpenURL` says yes to everything, so the web half composes the two web links itself (as `directionsUrl`
does now). Its Expo config plugin adds 27 iOS schemes and a package query for an Iranian taxi app: **we do not use
the plugin**; we add only our own entries (below). On Android its `showLocation()` is an `Alert` (at most three
buttons), so C on Android uses a plain `geo:` link instead. A line in `app/deps.md` (rule 30) when it is added.

Notes from its code (3.15.0): on Android it lists Google Maps when `https://www.google.com/maps/` can open, which is
true with any browser, so "Google Maps" is always offered there (it opens the app if installed, else the browser). On
iPhone it checks `comgooglemaps://` and `waze://`; Apple Maps is `maps://`.

## iOS `LSApplicationQueriesSchemes` and Android `<queries>`
| option | iOS (`app.json` `ios.infoPlist.LSApplicationQueriesSchemes`) | Android (`<queries>`, through a small config plugin) |
|---|---|---|
| A, B | `comgooglemaps`, `waze` | `<intent>` VIEW `https`; `<intent>` VIEW `waze`; `<intent>` VIEW `geo` |
| C | `comgooglemaps`, `waze` (to list them in the iPhone sheet) | `<intent>` VIEW `geo` (to know something opens it) |

Apple Maps needs no entry (the package's own list has none). The app has no such entries today (`app.json`).

## Not verified
- Nothing ran on a phone (owner rule: web first). The iPhone and Android sheets in C are drawn from memory of iOS 18 and
  Android 14, not captured; Android's "Open with" for `geo:` and where it keeps "Always" vary by maker and version.
- `canOpenURL("maps://")` with no `maps` entry: taken from the package's docs, not tried.
- The menu and the Settings row at the largest text size: drawn at size 1 only. The chips wrap (four of them already
  take two lines at size 1); the build proves sizes 1.15 and 1.3 (`tools/system-text-labels.test.ts`).
- Dark and colour-blind themes: not drawn.

## The question (dialog-ready; header "Parking")
When you tap Parking, how should the app let you choose a map app, and keep a default? (On the website the menu has
Google Maps and Apple Maps. The phone version follows your pick.)
- **A: Our menu, Always switch (Recommended).** A menu in the app's own look lists the map apps on the phone; tap one
  to open it. An "Always use this app" switch under the list makes it the default. Settings shows the default, and
  "Ask each time" clears it.
- **B: Our menu, then Once or Always.** The same menu, but you pick an app and then tap "Just this time" or "Always".
  One more tap every time. The same Settings.
- **C: The phone's own menu.** The iPhone's and Android's own list. The iPhone list has no "Always": you set a default
  in Settings. On Android the phone keeps its own "Always", which the app cannot show or clear.
