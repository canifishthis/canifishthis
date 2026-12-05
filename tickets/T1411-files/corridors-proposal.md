# T1411 step 2 — Offline satellite corridors: the proposal (pictures, whole options, one question)

Owner 2026-12-04: "make sure the satellite corridors comes as a proposal before fully implementing ... like when zoom
hides corridors we probably want outline of where it would be when zoomed out/in etc if it isnt visible". Owner
2026-12-05: "make sure the proposals first wave uses webapp. then only latter the mobile app after we nail it down with
webapp first." So every picture is the **web app** (MapLibre GL). The phone (Mapbox) version follows once he has
picked on web. Nothing is built in the app; this page and the pictures are the whole change.

Pictures (all in this folder):
- `corridors-proposal.png`: the one sheet for the question. Columns Today, A (recommended), B, C. Rows: 1 province,
  2 region, 3 river inside the saved zoom, 4 close-up past the saved detail, 5 how you start, 6 the saved list.
- `corridors-today.png`, `corridors-A.png`, `corridors-B.png`, `corridors-C.png`: each column larger.

How they were made: the real web app (`scripts/app-dev.sh`, light theme, 1280 wide), its own map, tiles and fonts.
Through the DevTools protocol (no app change): the corridor layers were added to the page's MapLibre map, and the
satellite tiles were limited to the tiles that touch a saved corridor, inside its saved zooms. The rest got no tile, so
the map draws what a phone in airplane mode would draw. Rows 5-6 are mockups drawn on the real screens (the water's
Map tab, the Offline maps window, the Layers sheet) with the app's tokens. Scripts: the lane's scratchpad (not kept).

The same examples everywhere: **Cowichan River**, whole river (45.4 km), saved at Standard detail; **Mamquam River**,
lowest 12 km of 35.2 km, saved at Close-up detail (shown downloading). Satellite is chosen; there is no internet.

## Numbers (measured from the atlas lines; corridor 400 m each side, as the prototype)

| saved | km | area | tiles z11-14 | tiles z15-16 | packs Standard (z11-14) | packs Close-up (z11-16) |
|---|---|---|---|---|---|---|
| Cowichan, whole | 45.4 | 35.3 km² | 68 | 456 | 4 | 119 |
| Mamquam, lowest 12 km | 12.0 | 9.9 km² | 24 | 137 | 3 | 39 |

- Packs: Mapbox counts tile packs by zoom band (0-5, 6-10, 11-14, 15-16); a pack is one tile of the band's lowest
  zoom that the region touches. **750 packs per device.** Close-up costs about 2.6 packs per km of river (Cowichan
  119 / 45.4), so a device holds about **285 km of Close-up river**; Standard is about 0.1-0.25 packs per km
  (thousands of km). The limit only bites at Close-up. Adding the 6-10 band would cost 1-2 packs more per river.
- Size: NOT MEASURED. Mapbox publishes no tile size; at 30-80 KB per satellite tile, Cowichan is 2-5 MB Standard and
  16-42 MB Close-up; Mamquam Close-up 5-13 MB. The pictures say "about 3 MB" / "about 26 MB" (50 KB a tile).
  The first build measures it on the Mapbox test phone, and the sheet's figure comes from Mapbox's own estimate.
- The prototype's estimates (0.45 packs and 1.9 MB per km Standard; 4.4 packs and 10 MB per km High) are higher
  than this count; the head-to-head's 5.9 packs per km used wider boxes (±500 m), not a corridor shape.

## Engine limits every option meets
- **Mapbox (phones):** offline tile regions (TileStore) take a GeoJSON shape and a zoom range: the corridor polygon
  goes in as it is. 750 packs per device; offline is billed as monthly users (written confirmation still owed, T1155
  Work 4); no sharing of packs between devices. The satellite past the saved zoom is the saved tile stretched.
- **MapLibre GL (web):** no offline store, and Esri's terms forbid keeping its tiles. So on the web nothing is really
  downloaded: the web shows the look (these pictures) and, once he picks, the web keeps the drawn map. Every map
  layer used here (a GeoJSON line, a GeoJSON fill, a raster zoom range) is drawn the same by both engines; these
  pictures prove it on MapLibre.
- **MapLibre Native (phone fallback):** it has offline regions with a shape, but its satellite is Esri, which may
  not be kept: on the fallback the download is hidden and saved Mapbox packs are not readable (the handoff: switching
  back tells the user their saved satellite is gone; never a blank map).
- Layers go through `layers.source.json` + `pnpm style:build` (rule 28); colours by token (outline: `color.ui.accent`,
  "you chose this"; the dim outside: `color.ui.basemap.ground`). New words go in `core` with whole-string tests (33).

## Today
Satellite chosen with no internet: the drawn map everywhere, no satellite (rows 1-4). The Layers sheet shows
"Corridors · Close-up photos of rivers. Download them to use offline. · COMING SOON". Offline maps lists the
regulations, the PDF and the map; `OFFLINE_WORDS.imagery` ("Satellite by area") exists but has no rows.

## A — Outline at every zoom, clean edge (recommended)
- Map: a saved corridor always has its outline (accent, 3-4 px, white casing). Zoomed out (province, region) it reads
  as a bold line along the river; a note under the day chip says "Satellite saved for offline. Zoom in to see it inside
  the outline." Inside the saved zoom: satellite inside the outline; everything outside is dimmed (a fill over the
  satellite's tile overhang and the drawn map), so the edge is the corridor's shape, not tile squares. Past the saved
  detail: the saved picture stretched, outline kept, note "Saved satellite is less sharp past this zoom." Online: the
  online satellite everywhere, outline still shown, so you see what works offline.
- Start: a "Save satellite for offline" button on the water's Map tab, under "Show all 5 parts" (where the prototype
  puts it). A window: Whole river / Part of it (ends chosen on the map); Standard / Close-up, each with the same spot's
  picture at that detail (the owner's "see the quality"); a cost box ("About 3 MB on this device. Uses 4 of the 750
  satellite pieces this device can keep. 39 are used now."); Download. Append only: a part already saved is counted
  out of the cost and shows as saved (owner 12-04).
- List: More > Offline maps, "Satellite by area" (the words that exist): pieces used, each corridor with its state
  (Kept / Downloading with a bar and Stop / Waiting for Wi-Fi / Download failed), size, Remove. Storage used
  includes it.
- Cost **M** (layers S, window M, list S, the ends-on-the-map picker M). Risk: low. The dim fill must be remade when a
  corridor is added or removed (one polygon with holes, fine for tens of corridors); the dim outside may read as
  "greyed out" to some.

## B — Outline only where satellite is hidden
- Map: the outline shows only where the satellite does not (zoomed out; past the saved detail). Inside the saved zoom
  the satellite shows as the raw tiles, square edges reaching up to one tile past the corridor (about 3 km at z12),
  no outline. Past the saved detail the satellite stops: the drawn map and the outline, note "Saved satellite stops at
  this zoom. Zoom out to see it."
- Start: from the map: tap rivers to pick them (each picked river outlined); a bottom card: picked rivers with Unpick,
  Standard / Close-up, "About 3 MB · uses 4 of 750 satellite pieces", Cancel / Download.
- List: in the Layers sheet; the "Corridors" tile becomes "Saved satellite", rows below with Show / Remove / Stop.
- Cost **M-L** (a pick mode on the map, one satellite layer per detail level). Risk: medium: the square edges look like
  a broken map; picking small creeks by tapping is hard; the Layers sheet grows.

## C — The prototype as sent
- Map: no outline at any zoom; satellite from z11 inside the saved tiles (square edges); stretched past the saved
  detail; below z11 nothing shows where satellite is saved (the owner's worry).
- Start: "Save offline satellite · Corridor" on the water's Map tab; the sheet's words as sent ("Corridor section",
  "Whole River / Custom Section", "STANDARD · z11–14 / HIGH DETAIL · z11–16", "Est. 3.4 MB · 4 packs",
  "43 / 750 packs").
  Drawn with the app's tokens, not the prototype's purple.
- List: More > Offline maps, "Offline satellite · 43 / 750 packs", rows with View / Delete; progress only in the sheet.
- Cost **S-M**. Risk: medium: zoom and pack words are not plain for an ESL reader; nothing marks saved satellite when
  zoomed out.

## Recommendation: A
It answers his words directly: the outline shows where the satellite is at every zoom, and the dim outside shows where
it ends, so no square tile edge ever looks like a broken map. It keeps the prototype's place (the water's Map tab) and
his 12-04 asks (see the quality, cost first, append only), and uses words that exist ("Satellite by area"). All of it is
plain style layers both engines draw. Cheaper than B; C leaves his outline question unanswered.

## The question (one, whole options)
**Offline satellite corridors (picture `corridors-proposal.png`, web app; the phone follows your pick): how should a
saved corridor show, and how do you save one?**
- **A (Recommended):** outline at every zoom; inside it the satellite with everything outside dimmed; past the saved
  detail the picture is stretched with a note. Save from the water's Map tab (whole or part, Standard / Close-up with
  pictures, cost first); list, progress and Remove in More > Offline maps.
- **B:** outline only where the satellite is hidden (zoomed out, or past the saved detail, where satellite stops);
  raw square tile edges in between. Save by tapping rivers on the map; list in the Layers sheet.
- **C:** the prototype as sent: no outline; satellite from z11; zoom and pack words; View / Delete in Offline maps.

Default while waiting: nothing is built (his rule: proposal first).

## Not verified / not pictured
- Mapbox itself: not drawn (no Mapbox emulator for this lane, and his web-first rule). Pack counts follow Mapbox's
  published bands, not a real download; MB per tile is unmeasured.
- Only light theme, web 1280. Not shot: dark, cvd, web 900, text scale 1.15 / 1.3. The water's Map tab and Offline maps
  window are real; the buttons, windows and rows in them are mockups.
- Not pictured: "Part of it" ends on the map, a lake (its corridor would be the shore ring), the Map key row for the
  outline, the failed and waiting-for-Wi-Fi rows, the online-with-outline state.
- In the dev web app, switching to satellite logs "this.expression.interpolationFactor is not a function" in the
  console before any corridor layer is added (seen here; not followed up).
