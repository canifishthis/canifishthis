# T1420 — The map's text credits sit well beside the Mapbox logo

Status: OPEN — filed 2026-12-04; for 0.12.0 (T1411); not started; after #600 (the wordmark move)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1420 | The map's text credits sit well beside the Mapbox logo | OPEN | — | the owner's pick in T1431 (one question for T1431, T1428, T1420), then build on both engines |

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
