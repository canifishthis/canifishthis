# T1431 + T1428 + T1420: the bottom of the map, one proposal

Pictures and whole options only; nothing is built. One question for the owner at the end.

- **The sheet:** `bottom-proposal.png` (Today, then A (Recommended), B, C; six maps each).
- **One strip per option:** `bottom-today.png`, `bottom-a.png`, `bottom-b.png`, `bottom-c.png`.
- **The fish pictures:** `fish-candidates.png` (each set at chip size, light and dark, on and off). The cut-outs
  are in `fish/`.

**How the pictures were made.** They come from the web app (`scripts/app-dev.sh`, MapLibre) at 360 px wide, around
Chilliwack and the Vedder River, made 2026-12-05. The options are mockups drawn over those real screenshots. Today's
controls are hidden and copied into their new places, so they keep the app's own parts and tokens. The pictures and
the outlines are new. MapLibre draws no Mapbox logo, so the logo is **drawn** (labelled "logo: drawn") where it would
sit on the phone, at Mapbox's size (85 x 21). **The phone (Mapbox) version follows the owner's pick** (owner
2026-12-05: web first, then the phone).

The six maps in each row:
- the three main map tabs: Rules, Conditions and Facts;
- the water page's Map tab and its Facts fish map (the small maps);
- the Rules map in dark.

The local dev server answers 404 for `/assets/fonts/`, so the pictures were given the app's own WOFF2 files
(`app/tools/seo/fonts/`) through the browser; without them the web app draws a fallback face. The Facts map shows
"Runs | Depth" here (Stocked shows only where it has data). Local-only gaps, the same in every row: the local server
has no live gauges ("no live gauge data") and no run-timing file. Its run-timing warning banner is hidden.

## The options

The rules all options keep:
- the top holds only search and the day;
- the floating "Key" stays near the bottom;
- no +/- buttons;
- square corners;
- every press is 44 px;
- the switch stays a visible segmented control, never a menu.

The same rule holds on every map: wherever a map has a switch, it sits in the same place. No small map has a switch
today, so the small maps only show where the credits go.

### A. Foot line + credits row (Recommended)
- **Switch:** it stays where it is today (the owner's T1189 pick of 2026-11-28): the floating line at the foot, with the
  Key first, then Game fish | Salmon. Conditions shows Flow | Level | Temp | Change there; Facts shows Runs | Depth.
- **Fish (T1428):** a painted rainbow trout and a painted sockeye in its red spawning colours. Both are public domain
  (USFWS). The trout is silver with a pink band; the sockeye is red with a green head. They differ in colour and in
  shape.
- **Credits (T1420):** the Mapbox logo, the © and the scale bar share one row, just above the foot line, from the left
  edge. The logo stays in its default corner (bottom-left), and the © sits right beside it. The small maps use the
  same row at their bottom edge. On the web (no logo) the row is the © and the scale.
- **Why first:**
  - it keeps the owner's latest placement, which sits in thumb reach;
  - the logo and the © become one group (what T1420 asks);
  - the stack on the left is 32 px lower than today on the phone;
  - the same row works on every map, small ones included.
- **Cost: S-M.** Two pictures in the switch, plus their licence lines. The credits move into one row
  (`wordmarkAt`, `MapCredits`, and `FootLine` no longer keeps room for the ©). Then the build on both engines.
- **Risk: low.** The switch gets 34 px wider (192 -> 226, measured). At 320 px the line has 288 px and needs 276,
  because the © no longer takes room at its end (today it keeps 60 px). At the largest text it wraps rather than clips
  (T1203); check it. When the Key card is open it covers the row, as it covers the logo today; check that on the
  phone.

### B. Right rail
- **Switch:** it moves to the right rail, under locate and layers: one button per choice, with a picture over the word.
  Conditions has four buttons; Facts has two.
- **Fish:** the app's own fish ID photos: rainbow trout (Freshwater Fisheries Society of BC) and sockeye (WDFW). They
  are already in the app and already self-hosted.
- **Credits:** the logo moves to the bottom-right, beside the © (Mapbox allows any corner). The bottom of every map is
  one row: the Key, the scale, then the logo and the ©.
- **Cost: M.** A new rail button shape (a picture over a word); four stacked buttons on Conditions.
- **Risk: medium.**
  - It undoes T1189 (2026-11-28), which moved the switch from the rail to the foot; T425 had put it on the rail.
  - The rail sits at the top right, out of one-hand reach.
  - The rail grows by about 128 px on Rules and 188 px on Conditions, over the map's right side.
  - Bigger text makes the rail wider.

### C. Under the search (breaks a rule)
- **Switch:** it moves to the top, under the search. The day chip moves down one row.
- **Fish:** plain outlines (silhouettes), tinted with the chip's ink: CC0 and public domain (PhyloPic).
- **Credits:** the same bottom row as B.
- **Cost: M. Risk: high.**
  - **It breaks "top = search + day"** (T367 / T1202): the top gets three rows.
  - The top is the hardest place to reach with one hand.
  - At 16 px high the two outlines look almost the same; only the hooked jaw differs.

### D. One chip that opens the choices: not drawn
A chip that always shows the current mode ("Game fish ▾") and opens the choices would save the most room. The owner
rejected hiding a two-way choice in a menu (T367 / T1202; recorded as "two-option choices stay a visible segmented
control"), so it is listed here only.

## Screen space

Every number is in CSS px at 360 x 780, on a map 360 x 723 (the map above the tab bar).

**The bottom stack** is how far up from the map's bottom edge the bottom controls reach on the left. It comes from the
app's own geometry (`FootLine`, `GEOMETRY`, `wordmarkAt`):

| | Rules map, phone (Mapbox) | what it is made of |
|---|---|---|
| Today | 122 | line 44 + 10 under; scale 10 + 26 + 5; gap 6; logo 21 |
| A | 90 (-32) | line 44 + 10; gap 8; one row 28 |
| B | 54 (-68) | one row 44 + 10; but the rail grows by about 128 (Rules) and 188 (Conditions) |
| C | 54 (-68) | one row 44 + 10; but the top grows by one row (52) |

**Measured from the pictures:** for each picture, the same map was shot again with every control hidden. The
difference is what the controls cover, shadows included; the "logo: drawn" tags are left out. Covered = share of the
map hidden by controls. Bottom band = how high the bottom controls reach.

| | Rules: covered / bottom band | Conditions | Facts | Water page Map (small) | Water page fish map (small) |
|---|---|---|---|---|---|
| Today (logo drawn) | 14.7 % / 134 | 17.9 % / 189 | 25.7 % / 242 | 5.5 % / 80 | 3.6 % / 43 |
| A | 15.2 % / 98 | 17.9 % / 153 | 25.8 % / 206 | 5.6 % / 54 | 3.6 % / 46 |
| B | 15.0 % / 54 | 20.2 % / 109 | 26.7 % / 162 | 5.6 % / 96 | 3.7 % / 46 |
| C | 15.2 % / 54 | 17.6 % / 109 | 25.8 % / 162 | 5.6 % / 96 | 3.7 % / 46 |

What the numbers say:
- **No option frees much map in total:** it moves things around, so the covered share stays within 1 point (B's
  four rail buttons on Conditions add 2.3).
- **A clears 36 px of the bottom band** on every main map while the switch stays where the thumb is.
  The fish pictures make the switch a little wider (+0.5 point).
- **B and C clear the bottom the most** (-80 px), but put the same controls at the top, out of reach.
- On the small maps, A puts the credits in one row at the bottom edge (54 px on the water page's Map, against 80 today).
  B and C stack the logo and © over the expand button (96 px).

## How other map apps place their layer switch

Research 2026-12-05 (a research agent). **No row is confirmed from the app's own fetched page**: Google's row is a 2017
news report, the others come from search summaries of the apps' help pages. Read it as a rough map; app layouts change
often.

| App | Where | What | Is the current mode shown? |
|---|---|---|---|
| Google Maps (phone) | top right, under the search | a round layers button that opens a sheet: map type, then details (traffic, transit) | no |
| Apple Maps (iPhone) | top right | a button that opens a card: Explore, Driving, Transit, Satellite | yes: the button's icon changes |
| onX Hunt / Fish | basemap button lower right; layers lower left | each opens a menu (Satellite, Topo, Hybrid; overlays) | not stated |
| Gaia GPS | a layers button on the map | opens a drawer with check marks | not stated |
| Fishbrain | top right of the map | a layers button that opens depth and source settings | not stated |
| Navionics Boating | "Map options" (place not found) | chart and overlay combinations | not found |

Sources: 9to5google.com/2017/09/25/google-maps-fab-layer-controls/ (a 2017 news report, not Google's own page);
support.apple.com/guide/iphone/iph10d7bdf26/ios; support.onxmaps.com article 360052574531;
help.gaiagps.com article 9067661557399; fishbrain.helpshift.com FAQ 143; apps.apple.com/app/id744920098.

**What this says.** Most apps hide their layers behind a button at the top right and show the choice in a sheet. Only
Apple shows the current mode on the button. Our switch is different: it changes what the colours mean, so it stays a
visible two-way control (the owner's ruling). Only onX is said to put its map buttons low on the screen. Option A
keeps the switch in thumb reach, beside the Key it changes.

## The fish pictures (T1428): sources and licences

The owner's rule: self-hosted only (fonts, sprites and data from our own servers; no hot-linking). Every candidate
below can be copied to our servers. The public-domain, CC0 and PDM files are in `fish/` as cut-outs (background
removed, the sockeye turned to face left like the trout). Nothing was added to the app's assets.

| Set | Fish | Author | Source page | Licence | Credit line |
|---|---|---|---|---|---|
| A painted | rainbow trout | Duane Raver, USFWS | https://commons.wikimedia.org/wiki/File:Oncorhynchus_mykiss_mid_res_150dpi.jpg | Public domain (US federal work); no attribution required | "Duane Raver / USFWS" (courtesy) |
| A painted | sockeye, spawning male | Timothy Knepp, USFWS | https://commons.wikimedia.org/wiki/File:Oncorhynchus_nerka.jpg | Public domain (US federal work); no attribution required | "Timothy Knepp / USFWS" (courtesy) |
| B photos | rainbow trout | Freshwater Fisheries Society of BC (GoFishBC) | `app/apps/mobile/assets/fish/rainbow-trout.webp` | no open licence: the fish manifest says the owner holds permission (2026-10-20) | as in the fish ID pane |
| B photos | sockeye, spawning | WDFW (eRegulations WA) | `app/apps/mobile/assets/fish/sockeye-salmon-spawning-phase.webp` | as above | as in the fish ID pane |
| C outlines | rainbow trout | Margot Michaud | https://www.phylopic.org/images/1df5b970-3302-4e5b-8df1-a3d9fb5744d3 | CC0 1.0 | none required |
| C outlines | sockeye | xgirouxb | https://www.phylopic.org/images/3c098bb8-4158-4777-b567-80e48049409c | Public Domain Mark 1.0 | none required ("xgirouxb / PhyloPic", courtesy) |

The licences were read from the Commons API and the PhyloPic API (2026-12-05). These were looked at and dropped:
- the USFWS coho file (an underwater photo with a background);
- the Pearson Scott Foresman sockeye (a grey engraving);
- the flat "salmon" and "steelhead" icons on Commons (generic, and one is a cartoon at an angle);
- a USFWS rainbow trout photo (it has a background).

The picture style can move to another option: say so with the pick. Whatever is picked is written into `NOTICE`
and the source registry when it is built. Set B's permission was given for the fish ID pane; whether it covers a
control icon is the owner's to confirm.

## The Mapbox logo and credits: Mapbox's rules

From https://docs.mapbox.com/help/getting-started/attribution/ and the SDK sources, read 2026-12-05:
- **The logo is required** on a map that uses Mapbox styles or data, and it may not be restyled ("You may not style
  the Mapbox logo", as `chrome.ts` cites the guide). It may sit in any corner but must stay on the map. No minimum
  size or clear-space rule was found.
- **Its size:** 85 x 21 pt on iOS (`LogoView.swift`, Regular: a 21 x 21 mark plus the word). The Android size was not
  found; it is taken as the same.
- **Default margins:** iOS puts the logo bottom-left and the (i) button bottom-right, 8 pt in (`OrnamentOptions.swift`).
  Android `LogoSettings`: bottom-left, 4 px margins.
- **Text credits:** at least "© Mapbox", "© OpenStreetMap" and "Improve this map", each linked; satellite adds
  "© Maxar". With the SDK's own (i) button nothing more is needed. Without it, the guide asks for the text on the
  map and a telemetry opt-out elsewhere in the app, and says a custom approach needs Mapbox's approval. Ours is a
  custom © button (`MapCredits`, T424); none of the options changes that, but the build ticket should check it.
  Colour and size may change if the text stays readable.
- The app today: the logo is bottom-left, on the scale's left edge, above the scale (`wordmarkAt`, owner 2026-12-04:
  "bottom left is good"). The © is bottom-right, at the end of the foot line.

## The question for the owner

Ask it as one dialog, with `bottom-proposal.png` shown just before it.

- **Header:** Map bottom
- **Question:** "How should the bottom of every map look: the mode switch, the fish pictures and the map credits? The
  picture shows Today, then A, B and C on six maps."
- **Options:**
  1. **A: Foot line + credits row (Recommended).** The switch stays at the foot, with painted trout and sockeye. The
     Mapbox logo, © and scale share one row above it, the same on small maps.
  2. **B: Right rail.** The switch moves under locate and layers, with fish photos. One bottom row: Key, scale, logo
     and ©. Undoes the 11-28 move.
  3. **C: Under the search.** The switch goes under the search, with fish outlines; the day moves down. Breaks "top =
     search + day".

After the pick: a build ticket for the pick (through the `ui` agent, both engines), the phone pictures, then the
choice of fish style if he wants another set.

## Not checked
- Every picture is web (MapLibre) at 360 px, light (plus one dark). Not pictured: 320 px, the largest text, CVD,
  desktop, the water list half up, and the phone (Mapbox), which follows the pick.
- The Mapbox logo is a drawing at Mapbox's size, not the SDK's art. The Android logo size was not found.
- The app-comparison table: no row was read on the app's own page (a 2017 news report and search summaries).
- B's photo permission for use as a control icon.
