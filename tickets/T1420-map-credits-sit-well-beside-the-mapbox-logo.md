# T1420 — The map's text credits sit well beside the Mapbox logo

Status: DONE — c2d38fe26, merged 2026-12-05 in #633 with T1428; the owner kept the lifted row 2026-12-06; his new ask, a
printed text-credit line beside the logo, is T1435

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1420 | The map's text credits sit well beside the Mapbox logo | DONE | `c2d38fe26` | nothing: the open Key lifts the row (owner 12-06); a printed credit line is T1435 |

Source: owner 2026-12-04: "make sure text attributions sit nice on map with the mapbox logo too".

## Today (after #600)
- The Mapbox logo is bottom left, above the scale bar, at the SDK's size (it may not be restyled or shrunk: Mapbox's
  attribution guide). The text credits are the "©" chip bottom right (`app/packages/map/src/MapCredits.tsx`). It opens
  the credits: © Mapbox, © OpenStreetMap, the imagery (Maxar on Mapbox satellite; Esri on MapLibre), and "Improve this
  map".
- Notes from the Mapbox lane:
  - when the water list covers the bottom of the map, the logo, the scale and the © chip are all hidden;
  - labels at the left edge run off on Mapbox (T1394);
  - Mapbox satellite also credits © OpenStreetMap (T1148).

## What done looks like
- A proposal first (owner rule: 2-4 whole options with pictures). Each option shows the logo and the text credits
  together, on the main map (streets and satellite), the Info / Conditions small maps, and with the water list half up.
  Show Mapbox and MapLibre and light and dark, against "Today". Options may include:
  - the © chip next to the logo;
  - short text credits in a line beside it;
  - the chip where it is today.
- Within Mapbox's terms (https://docs.mapbox.com/help/getting-started/attribution/): only the SDK's own (i) button
  may put the text credits a tap away. Without it they sit on the map, with a telemetry opt-out in the app; any
  other way needs Mapbox's approval. They name every source on screen. (Corrected 2026-12-05: this line said
  "visible or one tap away", which misread the guide.)
- Nothing overlaps: the scale bar, the Game fish row, the water list, the key. The credits stay readable at the largest
  text (T1418).
- Built through the ui agent (ui-change skill), on both engines (owner rule), with tests on the credit text per engine
  and imagery.

## Proposal (2026-12-05)
- One proposal for the whole bottom of the map, with T1431 (where the switch sits), T1428 (fish pictures) and T1420
  (credits beside the Mapbox logo): `tickets/T1431-files/bottom-proposal.md`. It asks two questions: the placement
  (`tickets/T1431-files/bottom-proposal.png`: Today, then A (Recommended), B, C) and the fish pictures
  (`tickets/T1431-files/bottom-fish.png`). Web pictures first; the phone (Mapbox) version follows the owner's pick.
- Mapbox's logo and credit rules are in the proposal. In every option the phone shows the logo with the SDK's own
  (i) beside it (Android's default places them so), in place of our own ©. The web keeps our © (it draws no
  Mapbox data).

## Owner
- [x] 2026-12-05 — asked as T1431's "Map bottom" question (`T1431-files/bottom-proposal.png`) → "A: Switch stays at
  the bottom (Recommended)": the Mapbox logo, its (i) and the scale share one row just above the switch.
- [x] 2026-12-06 — an open Key lifts the credits row above its card, or the card covers it
  (`T1431-files/after-web-360-key-open.png`) → "A: Row lifts above card" (as built).

## Built (2026-12-05)
- ONE ROW over the foot line (`footRow`, `app/packages/map/src/chrome.ts`), from the left: the Mapbox logo (Mapbox maps), the credit
  button, the scale, Esri's badge (satellite). The credit button is the SDK's own (i) on a Mapbox map (`engineCredits`, said once by the
  engine, `native/engine.ts`; our © is not drawn there; the opening OpenStreetMap line still shows) and our © everywhere else, the web
  included. The web gets no logo and no (i). The geometry is named in `GEOMETRY` (`target` 44 px press, `chip` 28, `buttonGap` 14,
  `scaleBottom` 8).
- `FootLine` keeps no room for the ©; `insetCredits`, `footCreditsInset`, `creditsRoom`, `BADGE_LIFT` and the card's `lift` are gone: the
  row stands over the whole foot block, an open key card included, so a credit is never covered.
- Tests: `tools/footrow-place.test.ts` (the numbers, the engines' props), `tools/map-credits.test.ts`, `MapCredits.render.test.tsx`,
  `adapter-contract.render.test.tsx` (credit text per engine: Mapbox draws the SDK's (i), the web / MapLibre our ©), the Chrome layout
  tests in `tools/system-text-labels.test.ts`.
- Not verified: the SDK's own (i) size and its credits panel on a Mapbox phone (see the PR for the device run).

## Review fixes and device proof (2026-12-05)
- Mapbox phones (Android n1_pixel_mapbox, iPhone n1_iphone_mapbox, pictures `T1431-files/mapbox-*.png`): logo, the SDK's (i) and the scale stand in one row over the foot line and do not overlap, light, dark and satellite.
- FOUND ON THE DEVICES: the SDK's (i) did not list the OpenStreetMap wording or the Province: for a vector source read from the local tile server the SDK uses the TileJSON's attribution (the archives carry none) and ignores the style's. Fixed: `groundCreditParts` (credits.ts) adds an empty GeoJSON source per always-drawn credit to the phone's style; the (i) now lists "(c) OpenStreetMap contributors" and "Province of British Columbia" (pictures `mapbox-*-light-i-open.png`). `credits.test.ts` proves every `creditLines` line is in the sources the SDK reads, per look.
- The Mapbox logo plus Esri's badge cannot share a 320 px row: `footRow(..., { width, badge })` stands the badge on its own line over the row.
- The (c) is `ink` and underlined (was faint `sub`).
- OPEN LOOK QUESTION for the owner: opening the Key lifts the whole row above its card (a credit is never covered); the proposal said the open card covers the row "as it covers the logo today". Not decided here.
- Not ours: the (i) also lists "(c) Maxar" on the drawn map (Mapbox's own satellite tileset entry).

