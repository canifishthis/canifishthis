# T1423 — Tapping Parking: a choice of map app, and a default (the proposal)

Owner 2026-12-05: "add ticket to have a menu come up when clicking on parking that lets users choose which map app they
want to open or set default." Owner 2026-12-05: "make sure the proposals first wave uses webapp. then only latter the
mobile app after we nail it down with webapp first." **Nothing is built.** The phone version follows his pick.

Spots, and so Parking, are only in the phone app: the website shows "get the app" (`WebSpotsNotice`), and
`openDirections` is called only from `SpotHost.tsx:143`. **The pictures are the web app drawing the phone's screen**:
the store-shots build (`EXPO_PUBLIC_STORE_SHOTS=1`, `storeShots.ts`, never deployed) at phone size, 390 × 844. The
phone's own sheets in C are drawn and labelled as drawn.

Pictures (this folder; each option cropped to its sheet plus a strip with the Parking button, at twice the size of the
first round):
- `parking-proposal.png`: what a Parking tap shows (1 of 2): Today, A (recommended), B, why A.
- `parking-proposal-c.png`: what a Parking tap shows (2 of 2): C on iPhone, C on Android, what every option shares.
- `parking-proposal-settings.png`: the default in Settings: Today, no default, the line after "Always", a default set,
  the saved app removed, C on Android.
- The whole frames: `parking-spot-{today,A,B,Cios,Candroid,said}.png`, `parking-set{Today,Ask,Google,Removed,Android}.png`.

How they were made: `scripts/app-dev.sh` on free ports 39417 / 39418, headless Chrome, light theme, a seeded spot
"Gravel bar" on the Vedder River with a parking point. The menus are DOM drawn over the real page with the app's tokens
(`themes/light.json`), faces (`type.ts`), the Sheet's chrome (`Sheet.tsx`), `Button` and `SwitchControl` sizes. The
Settings part is a copy of the real Settings section (the Low-bandwidth row) with its words changed. The orange frame
marks what you tap; it is not part of the app. Example: an **Android phone with Google Maps and Waze**.

## Today
Parking (`openDirections`, `openLink.ts:44`) opens `directionsUrl` (`spotWords.ts:220`): Apple Maps on an iPhone,
Google Maps everywhere else. No choice, no default, nothing in Settings.

## Shared by every option
- The list holds only the map apps on the phone. Android: Google Maps, Waze, then **"Another map app"** ("Android shows
  the other map apps on this phone."): a `geo:` link to Android's own "Open with", for OsmAnd, Organic Maps and other
  offline apps anglers use (ticket: "others that take a `geo:` link"). An iPhone: Apple Maps, Google Maps, Waze (iOS
  has no such list, so no last row).
- Settings gets a new part, **Directions**: "Maps app" / "The app that opens when you tap Parking." Choices (the
  existing radio chips): **Ask each time** (no default), the map apps on this phone, and on Android "Another map app"
  (then Parking goes straight to Android's list). The line under them says what Parking does now. Clearing = choosing
  "Ask each time".
- **The saved app removed from the phone:** the choice goes back to "Ask each time", and the line says why: "Waze is no
  longer on this phone, so Parking asks again." (picked over keeping a "not on this phone" chip: one rule, nothing
  stale to clear by hand).
- One app on the phone: Parking opens it at once (no menu of one).
- **Website:** it has no Spots and no Parking today. If Spots ever come to the website, the same menu with Google Maps
  and Apple Maps (both web pages), in C too (a browser has no menu of its own); web and phone differ by file (rule 34a).
- Any other "Directions" in the app uses the same menu. Every new word goes into core `*_WORDS` with a whole-string
  test (rule 33).

## A — Our menu, Always switch (recommended)
- A bottom sheet in the app's own look: title "Directions to the parking", "Close", "Choose a map app.", then the
  **"Always use this app"** switch (off each time the menu opens) with "Turn this on, then tap an app: Parking will open
  that app at once from now on. To change it: More, then Settings.", then one big row per app (name + ↗, it leaves the
  app).
- The switch sits **above** the list, so a reader meets it before tapping an app (the review's point: below the list
  it came after the choice). Tap an app with it off: the app opens, nothing is saved. With it on: the app opens and
  becomes the default; the spot page then says once, under the buttons: "Parking now opens Google Maps. To change it:
  More, then Settings."
- Cost **M** (sheet S, Settings row S, the app list and URLs per app S-M, tests and phone proof M). Risk **low**.

## B — Our menu, then Once or Always
- The same sheet, but the rows are a choice (radio): pick an app, then **"Just this time"** or **"Always"** (the old
  Android chooser's shape, in the app's look). Same Settings and the same line after "Always".
- Cost **M**. Risk **low**, but every tap on Parking costs two taps, not one.

## C — The phone's own menu
- iPhone: the system action sheet (`ActionSheetIOS`) with our title and message, the apps, Cancel. It has no place for
  "Always": a default is set only in Settings.
- Android: Android's own "Open with" for a `geo:` link (Maps, Waze, OsmAnd ...), with Android's own "Just once" /
  "Always". **That "Always" is kept by Android**, outside the app: Settings cannot see or clear it, only say where.
- Cost **S-M**. Risk **medium**: it looks unlike the rest of the app; two different menus on two platforms; on Android
  a default can sit where the app cannot show it; and a plain `geo:` link opens the app **on a pin, not directions**,
  so the angler taps once more in the map app (A and B open Google Maps and Waze straight into directions).

## Recommendation: A (re-checked against B with the switch moved)
With the switch above the list, A's one weakness (meeting "Always" after the choice) is gone, and A keeps the one-tap
open that Parking has today: a reader who never wants a default never pays for it. B makes every reader decide "once or
always" on every tap. Both have the same Settings and the same words; A is the honest pick for a button tapped often,
B only if he wants the default question asked every time. C looks unlike the app, opens Android apps on a pin, and on
Android can keep a default the app cannot show.

**"Close" instead of "Done"** on this sheet (nothing is chosen by closing it). Every sheet today says "Done"
(`Sheet.tsx`, T41: "ONE close word for every sheet"), so this needs his yes, or the sheet keeps "Done".

## Packages (owner rule: a well-established package over hand-rolled code)
Measured 2026-12-05 from the npm registry (weekly downloads = the week to 2026-12-03).

| package | used for | weekly downloads | last release | licence |
|---|---|---|---|---|
| `react-native-map-link` | A, B: `getApps()` lists the map apps on the phone, each with its own `open()` (directions URL per app); C on iPhone: `showLocation()` is the system action sheet | 108,054 | 3.15.0, 2026-11-02 | MIT |
| `@expo/react-native-action-sheet` | considered for C; its Android sheet is its own JavaScript sheet, not the phone's | 513,478 | 4.1.1, 2025-02-25 | MIT |
| `react-native-open-maps` | not used: last release 2023 | 26,502 | 0.4.3, 2023-07-17 | MIT |
| `react-native-launch-navigator` | not used: last release 2022 | 3,020 | 1.0.9, 2022-12-02 | MIT |

`react-native-map-link` is plain JavaScript (`Linking` only, no native code, no dependencies): no R8 keep rule. Its
`appsWhiteList: ["apple-maps", "google-maps", "waze"]` keeps the named apps; "Another map app" is our own `geo:` row;
the words are passed in from core. On the web its `canOpenURL` says yes to everything, so a web half (if Spots ever
come there) composes its two links itself. **Its Expo config plugin is not used**: it adds 27 iOS schemes (counted in
3.15.0's `app.plugin.js`; the review said 28) and a query for Neshan, an Iranian navigation app; and on Android it adds
only `geo` and `waze` queries, **not `https`**, so on Android 11+ `canOpenURL("https://www.google.com/maps/")` would
say no and **Google Maps would be hidden**. Instead a local `apps/mobile/plugins/with-map-queries.js`, beside the
other plugins there, adds exactly the entries below. A line in `app/deps.md` (rule 30) when it is added.

From its code (3.15.0): on Android it lists Google Maps when `https://www.google.com/maps/` can open, true with any
browser, so "Google Maps" is always offered there (the app if installed, else the browser). On iPhone it checks
`comgooglemaps://`, `waze://` and Apple Maps by `canOpenURL("maps://")`.

## iOS `LSApplicationQueriesSchemes` and Android `<queries>`
| option | iOS (`app.json` `ios.infoPlist.LSApplicationQueriesSchemes`) | Android (`<queries>`, `plugins/with-map-queries.js`) |
|---|---|---|
| A, B | `maps`, `comgooglemaps`, `waze` | `<intent>` VIEW `https`; VIEW `waze`; VIEW `geo` (the "Another map app" row) |
| C | `maps`, `comgooglemaps`, `waze` (to list them in the iPhone sheet) | `<intent>` VIEW `geo` (to know something opens it) |

`maps` because Apple Maps can be deleted, and the library checks it with `canOpenURL("maps://")`. The app has no
such entries today (`app.json`).

## Not verified
- Nothing ran on a phone (owner rule: web first). The iPhone and Android sheets in C are drawn, not captured;
  Android's "Open with" for `geo:` and where it keeps "Always" vary by maker and version.
- Whether `maps` is needed in `LSApplicationQueriesSchemes` for `canOpenURL("maps://")`: added to be safe, not tried.
- A `geo:` link opening a pin rather than directions in OsmAnd and Organic Maps: from their docs, not tried.
- The menu and the Settings row at the largest text size: drawn at size 1 only. The chips wrap (four take two lines
  at size 1); the build proves sizes 1.15 and 1.3 (`tools/system-text-labels.test.ts`). Dark and colour-blind: not drawn.

## The question (dialog-ready; header "Parking")
When you tap Parking, how should the app let you choose a map app, and keep a default? (The phone version follows
your pick.)
- **A: Our menu, Always switch (Recommended).** A menu in the app's own look lists the map apps on the phone, and on
  Android "Another map app". An "Always use this app" switch at the top: turn it on, then tap an app to make it the
  default. Otherwise one tap opens the app. Settings shows the default, and "Ask each time" clears it.
- **B: Our menu, then Once or Always.** The same menu, but you pick an app and then tap "Just this time" or "Always".
  One more tap every time. The same Settings.
- **C: The phone's own menu.** The iPhone's and Android's own list. The iPhone list has no "Always": you set a default
  in Settings. On Android the phone keeps its own "Always", which the app cannot show or clear, and the map app opens
  on a pin, so you tap once more for directions.
