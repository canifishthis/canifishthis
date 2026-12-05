# T1431 + T1428 + T1420: the bottom of the map, one proposal

Pictures and whole options only; nothing is built. Two questions for the owner at the end: where the switch goes,
and which fish pictures it shows.

- **Question 1, the placement:** `bottom-proposal.png` shows Today, then A (Recommended), B and C. Each row has the
  Rules, Conditions and water page maps, plus a 2x close-up of the bottom of the Rules map and of the small map. A strip
  of the fish styles is at the foot. One strip per option: `bottom-today.png`, `bottom-a.png`, `bottom-b.png`,
  `bottom-c.png`.
- **The same options on the other maps:** `bottom-proposal-more.png` (Facts, the water page's fish map, Rules in dark).
- **Question 2, the fish pictures:** `bottom-fish.png` shows the real switch at 2x: Today, then painted (Recommended),
  photos and outlines, each chip on and off, light and dark. `fish-candidates.png` shows them at chip size; the
  cut-outs are in `fish/`.

**How the pictures were made.** They come from the web app (`scripts/app-dev.sh`, MapLibre) at 360 px wide, around
Chilliwack and the Vedder River, made 2026-12-05. The options are mockups drawn over those real screenshots. Today's
controls are hidden and copied into their new places, so they keep the app's own parts and tokens. The fish pictures
are new. MapLibre draws no Mapbox logo and no (i), so both are **drawn** (labelled) where they would sit on the phone.
The logo is at Mapbox's size (85 x 21); the (i) is drawn at 22 px, because its size was not found. **The phone (Mapbox)
version follows the owner's pick** (owner 2026-12-05: web first, then the phone).

Every row is made the same way:
- one search placeholder ("Where to fish today?");
- the fish map's +/- is hidden: the web draws it at this width, the phone draws none (`map-props.ts`);
- the local server has no live gauges ("no live gauge data") and no run-timing file, so its run-timing banner is
  hidden;
- the dev server answers 404 for `/assets/fonts/`, so the app's own WOFF2 files (`app/tools/seo/fonts/`) were given to
  the browser; without them the web draws a fallback face;
- the Facts map shows "Runs | Depth" here (Stocked shows only where it has data).

## The options

The rules every option keeps:
- the top holds only search and the day (C breaks this one);
- the floating "Key" stays near the bottom;
- no +/- buttons on the phone;
- square corners;
- every press is 44 px;
- the switch stays a visible segmented control, never a menu.

**The same in A, B and C, so they differ only by where the switch sits:**
- **Fish:** the painted set (question 2 can change it).
- **Credits on the phone:** the Mapbox logo with the SDK's own (i) button right beside it. Android's default already
  puts them together at the bottom left. This replaces our own © on the phone (see "Mapbox's rules": a custom button
  needs Mapbox's approval).
- **Credits on the web:** the web uses no Mapbox data, so our © stays, in the (i)'s place.
- **Small maps:** one row at the bottom edge, from the left: logo, (i), scale.

The same rule holds on every map: wherever a map has a switch, it sits in the same place. No small map has a switch
today.

### A. Switch stays at the bottom (Recommended)
- **Switch:** where it is today (the owner's T1189 pick of 2026-11-28): the floating line at the foot, with the Key
  first, then Game fish | Salmon. Conditions shows Flow | Level | Temp | Change there; Facts shows Runs | Depth.
- **Credits:** the logo, the (i) and the scale share one row just above the line.
- **Esri badge (web satellite only):** in that row, after the scale.
- **Why first:**
  - it keeps the owner's latest placement, in thumb reach and beside the Key it changes;
  - the logo and the credit button become one group (what T1420 asks);
  - the left stack is 29 px lower than today on the phone;
  - the same row works on every map.
- **Cost: S-M.** Two pictures in the switch, plus their licence lines. The credits move into one row (`wordmarkAt`,
  the SDK's attribution position, our © kept only on the web). `FootLine` no longer keeps room for the © on a phone.
  Then the build on both engines.
- **Risk: low.**
  - The switch gets wider with the pictures (measured: 192 -> 226 px, the outer box with its 1 px border; the review counted 191 -> 225). At 320 px the line has 288 px, because the © no longer takes
    room at its end (today it keeps 60 px).
  - At the largest text the line wraps rather than clips (T1203); check it.
  - When the Key card is open it covers the row, as it covers the logo today; check that on the phone.

### B. Switch on the side
- **Switch:** it moves to the right rail, under locate and layers, where it was before 11-28 (T425). There is one button
  per choice, with a picture over the word. Conditions has four buttons; Facts has two.
- **Credits:** the bottom of every main map is one row: the Key, the logo and (i), then the scale.
- **Esri badge (web satellite only):** in the bottom row, after the scale. At 320 px that row needs 310 px of 304, so
  the badge may need its own row; check it.
- **Cost: M.** A new rail button shape (a picture over a word); four stacked buttons on Conditions.
- **Risk: medium.**
  - It moves the switch back to where the owner moved it away from on 11-28 (T1189).
  - The rail is at the top right, out of one-hand reach.
  - The rail grows by about 128 px on Rules and 188 px on Conditions, over the map's right side.
  - Bigger text makes the rail wider.

### C. Switch under the search (breaks a rule)
- **Switch:** at the top, under the search. The day chip moves down one row.
- **Credits and Esri badge:** as in B.
- **Cost: M. Risk: high.**
  - **It breaks "top = search + day"** (T367 / T1202): the top gets three rows.
  - The top is the hardest place to reach with one hand.

**Not offered: one chip that opens the choices.** The owner ruled that a two-way choice stays a visible segmented
control, not a menu (T367 / T1202), so this is left out.

## Screen space

Every number is in CSS px at 360 x 780, on a map 360 x 723 (the map above the tab bar).

**The bottom stack** is how far up from the map's bottom edge the controls reach on the left of the Rules map, on the
phone. It comes from the app's own geometry (`FootLine`, `GEOMETRY`, `wordmarkAt`; the scale card is 26 + 5):

| | Bottom stack | What it is made of |
|---|---|---|
| Today | 122 | line 44 + 10 under; scale 10 + 26 + 5; gap 6; logo 21 |
| A | 93 (-29) | line 44 + 10; gap 8; one row of 31 (the scale card) |
| B | 54 (-68) | one row 44 + 10; but the rail grows by about 128 (Rules) and 188 (Conditions) |
| C | 54 (-68) | one row 44 + 10; but the top grows by one row (52) |

**Measured from the pictures.** Each map was shot again with every control hidden; the difference is what the
controls cover, shadows included. The "drawn" tags are left out. Covered = the share of the map hidden by controls.
Band = how high the bottom controls reach.

| | Rules: covered / band | Conditions | Facts | Water page Map (small) | Water page fish map (small) |
|---|---|---|---|---|---|
| Today (logo drawn) | 14.7 % / 134 | 17.9 % / 189 | 25.7 % / 242 | 5.5 % / 80 | 1.3 % / 43 |
| A | 15.3 % / 100 | 17.9 % / 155 | 25.9 % / 208 | 5.9 % / 54 | 1.7 % / 48 |
| B | 15.1 % / 54 | 20.5 % / 109 | 26.8 % / 162 | 5.9 % / 54 | 1.7 % / 48 |
| C | 15.2 % / 54 | 17.8 % / 109 | 25.9 % / 162 | 5.9 % / 54 | 1.7 % / 48 |

What the numbers say:
- **No option frees much map in total.** They move things around, so the covered share stays within 1 point. B's
  four rail buttons on Conditions add 2.6.
- **A lowers the bottom band by 34 px** on every main map, and the switch stays where the thumb is.
- **B and C lower it by 80 px**, but they put the switch at the top, out of reach.
- **On the small maps every option is the same:** one row at the bottom edge (54 px on the water page's Map, against
  80 today).

**For the build:** a 44 px press box around the (i) (or the web's ©) reaches 11 px past it. The scale card's ring
reaches 6 px out, so the scale stands 14 px after the button. Today's 10 px gap would let the press box overlap the
card by about 3 px.

## Background: how other map apps place their layer switch

This is background, not evidence. It comes from a research agent on 2026-12-05, and **no row was read on the app's own
page**. Google's row is a 2017 news report; the others are search summaries of the apps' help pages. App layouts
change often.

| App | Where | What | Is the current mode shown? |
|---|---|---|---|
| Google Maps (phone; 2017 report) | top right, under the search | a round layers button that opens a sheet: map type, then details | not found |
| Apple Maps (iPhone) | top right | a button that opens a card: Explore, Driving, Transit, Satellite | yes: the icon changes |
| onX Hunt / Fish | basemap button lower right; layers lower left | each opens a menu (Satellite, Topo, Hybrid; overlays) | not found |
| Gaia GPS | a layers button on the map | opens a drawer with check marks | not found |
| Fishbrain | top right of the map | a layers button that opens depth and source settings | not found |
| Navionics Boating | "Map options" (place not found) | chart and overlay combinations | not found |

Sources:
- 9to5google.com/2017/09/25/google-maps-fab-layer-controls/
- support.apple.com/guide/iphone/iph10d7bdf26/ios
- support.onxmaps.com article 360052574531
- help.gaiagps.com article 9067661557399
- fishbrain.helpshift.com FAQ 143
- apps.apple.com/app/id744920098

onX and Gaia were added to `docs/COMPETITORS.md`.

Most of these apps hide their layers behind a button at the top right. Apple shows the current mode on the button;
for the others it was not found. Our switch is different: it changes what the colours mean, so it stays a visible
two-way control (the owner's ruling).

## The fish pictures (T1428): sources and licences

The owner's rule: self-hosted only (fonts, sprites and data from our own servers; no hot-linking). Every candidate
can be copied to our servers. The public domain, CC0 and PDM files are in `fish/` as cut-outs: the background is
removed, and the sockeye is turned to face left like the trout. Nothing was added to the app's assets.

| Set | Fish | Author | Source | Licence | Credit line |
|---|---|---|---|---|---|
| Painted (Recommended) | rainbow trout | Duane Raver, USFWS | FWS record WVDR-54-Raver, "Rights: (public domain)", as quoted on https://commons.wikimedia.org/wiki/File:Oncorhynchus_mykiss_mid_res_150dpi.jpg | Public domain (US federal work) | "Duane Raver / USFWS" |
| Painted (Recommended) | sockeye salmon | Timothy Knepp, USFWS, 2001 | FWS National Digital Library item 5394, via https://commons.wikimedia.org/wiki/File:Oncorhynchus_nerka.jpg | Public domain (US federal work) | "Timothy Knepp / USFWS" |
| Photos | rainbow trout | Freshwater Fisheries Society of BC (GoFishBC) | `app/apps/mobile/assets/fish/rainbow-trout.webp` | no open licence: the fish manifest says the owner holds permission (2026-10-20), given for the fish ID pane | as in the fish ID pane |
| Photos | sockeye, spawning colours | WDFW (eRegulations WA) | `app/apps/mobile/assets/fish/sockeye-salmon-spawning-phase.webp` | as above | as in the fish ID pane |
| Outlines | rainbow trout | Margot Michaud | https://www.phylopic.org/images/1df5b970-3302-4e5b-8df1-a3d9fb5744d3 | CC0 1.0 | none required |
| Outlines | sockeye | xgirouxb | https://www.phylopic.org/images/3c098bb8-4158-4777-b567-80e48049409c | Public Domain Mark 1.0 | none required |

The licences were read on 2026-12-05 from the Commons file pages (with their FWS record lines) and the PhyloPic API.
The credit lines go into `NOTICE` and the source registry when the pick is built; for the Raver trout, the notice
cites the FWS record. These were looked at and dropped:
- the USFWS coho file (an underwater photo with a background);
- the Pearson Scott Foresman sockeye (a grey engraving);
- the flat fish icons on Commons (generic);
- a USFWS rainbow trout photo (it has a background).

At 16 px high the two outlines look almost the same (only the hooked jaw differs). The painted and photo sets differ
in colour and in shape.

## Mapbox's rules for the logo and the credits

From https://docs.mapbox.com/help/getting-started/attribution/ and the SDK sources, read 2026-12-05:
- **The logo is required** on a map that uses Mapbox styles or data, and it may not be restyled ("You may not style
  the Mapbox logo", as `chrome.ts` cites the guide). It may sit in any corner but must stay on the map. No minimum
  size or clear-space rule was found.
- **Its size:** 85 x 21 pt on iOS (`LogoView.swift`, Regular: a 21 x 21 mark plus the word). The Android size was not
  found; it is taken as the same.
- **Where the SDK puts them:**
  - iOS: the logo bottom-left and the (i) bottom-right, 8 pt in (`OrnamentOptions.swift`).
  - Android: the logo bottom-left with 4 px margins (`LogoSettings`), and the (i) bottom-left, 92 px in, just right of
    the logo (`AttributionSettings`).
- **The text credits:** at least "© Mapbox", "© OpenStreetMap" and "Improve this map", each linked; satellite adds
  "© Maxar".
- **Only the SDK's own (i) button may hide them a tap away.** Without it, the text credits must sit on the map, and the
  app must offer a telemetry opt-out elsewhere. Any custom approach needs Mapbox's approval.
- **The app today:** the phone shows our own © button (`MapCredits`, T424) with the SDK's (i) turned off. That is a
  custom approach Mapbox has not approved. **Every option therefore uses the SDK's (i) on the phone, beside the logo.**
- **For the build:** the (i) lists the attribution of each source in the style. Our own sources must carry their
  credit lines there (the streams and rules data, Esri or Maxar imagery), or the list is incomplete; check it per
  engine and imagery (T1420).

## The questions for the owner

Ask both in one dialog, with `bottom-proposal.png` shown just before it, and `bottom-fish.png` before the second.

**Question 1**
- Header: "Map bottom"
- Question: "Where should the Game fish | Salmon switch (and Flow | Level | Temp | Change) sit on every map? The
  picture shows Today, then A, B and C. In all three the Mapbox logo and its (i) sit together, and small maps get one
  row."
- Options:
  1. **A: Switch stays at the bottom (Recommended).** As today, at the foot beside the Key. The Mapbox logo, its (i)
     and the scale share one row just above it.
  2. **B: Switch on the side.** It moves back to the side, under locate and layers, where it was before. The bottom
     keeps one row: Key, logo with (i), scale.
  3. **C: Switch under the search.** It goes at the top, and the day moves down a row. This breaks "top = search +
     day".

**Question 2**
- Header: "Fish pictures"
- Question: "Which fish pictures should the switch show? This is a separate choice from where it sits."
- Options:
  1. **Painted (Recommended).** USFWS paintings of a rainbow trout and a red sockeye, public domain.
  2. **Photos.** The app's own fish ID photos. You still need to OK the photos as icons.
  3. **Outlines.** Plain outlines (free licence); the two look alike when small.

After the picks: a build ticket for them (through the `ui` agent, both engines), then the phone pictures.

## Not checked
- Every picture is web (MapLibre) at 360 px, light, plus one dark map. Not pictured: 320 px, the largest text, CVD,
  desktop, the water list half up, and the phone (Mapbox), which follows the pick.
- Satellite: not pictured. On the web the Esri badge sits beside the © today; each option above says where it goes.
- The logo and the (i) are drawings: the logo at Mapbox's size, the (i) at a guessed 22 px. The Android logo size was
  not found.
- Whether the SDK's (i) panel lists every source we draw.
- The fish map's +/- is hidden in every picture (web only).
- Whether the owner's permission for the photos covers using them as icons.
