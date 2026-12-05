# T1411 step 2 — Offline satellite corridors: the proposal (pictures, whole options, one question)

Owner 2026-12-04: "make sure the satellite corridors comes as a proposal before fully implementing ... like when zoom
hides corridors we probably want outline of where it would be when zoomed out/in etc if it isnt visible". Owner
2026-12-05: "make sure the proposals first wave uses webapp. then only latter the mobile app after we nail it down with
webapp first." So every picture is the **web app** (MapLibre GL). **On the web nothing is saved: the pictures show how
the phone will work.** The phone (Mapbox) pictures follow his pick. Nothing is built in the app.

Pictures (this folder; two sheets so each reads at chat size):
- `corridors-proposal-map.png`: how a saved corridor shows. Columns Today, A (recommended), B, C, D. Rows: 1 province,
  2 region, 3 river inside the saved zoom, 4 close-up past the saved detail.
- `corridors-proposal-save.png`: how you save one. Columns Today; A, B and C (one shared way to save); D. Rows: 5 how
  you start, 6 downloading / saved / size / remove.

How they were made: the real web app (own tile and web servers on free ports), light theme, 1280 wide, its own map,
tiles and fonts. Through the DevTools protocol (no app change), the corridor layers were added to the page's MapLibre
map, and satellite tiles were limited to those touching the saved corridor inside its saved zooms. The rest got no
tile, as on a phone in airplane mode. Rows 5-6 are mockups on the real screens (the water's Map tab, Offline maps)
with the app's tokens. The satellite drawn is Esri (the web's); the phone draws Mapbox Satellite (T1155: about as
sharp).

The same example in every column: **Cowichan River**, whole river (45.4 km), saved at Standard detail; **Mamquam
River**, lowest 12 km of 35.2 km, still downloading at Close-up detail. Satellite is chosen; there is no internet.
Storage: regulations 4.7 MB everywhere, plus the satellite each option holds.

## Numbers (measured from the atlas lines; corridor 400 m each side, as the prototype)

| saved | km | area | tiles z11-14 | tiles z15-16 | packs Standard (z11-14) | packs Close-up (z11-16) |
|---|---|---|---|---|---|---|
| Cowichan, whole | 45.4 | 35.3 km² | 68 | 456 | 4 | 11 |
| Mamquam, lowest 12 km | 12.0 | 9.9 km² | 24 | 137 | 3 | 7 |

- Packs, from Mapbox's table (https://docs.mapbox.com/android/maps/guides/offline/concepts/): the z11-14 band is
  indexed at z11 (about 85 tiles a pack), the z15-16 band at z12 (about 320 tiles a pack), so a pack is one z11 tile
  for Standard plus one z12 tile for Close-up (the prototype's README line 36 says the same 320). The limit: "The
  cumulative number of unique tile packs used in the tile regions cannot be greater than 750"; corridors that overlap
  share packs. Close-up costs about 0.24 packs per km of river (11 / 45.4), so 750 packs hold roughly 3,000 km of
  Close-up river: the limit is far away for corridors. The screens therefore show no pack figures; a warning near the
  limit is enough (not pictured).
- Size: NOT MEASURED. Mapbox publishes no tile size; at 30-80 KB per tile, Cowichan is 2-5 MB Standard and 16-42 MB
  Close-up; Mamquam Close-up 5-13 MB. The screens say "about 3 MB" / "about 26 MB" (50 KB a tile). The build takes
  Mapbox's own estimate before a download and measures one on the test phone.

## Engine limits every option meets
- **Mapbox (phones):** offline tile regions (TileStore) take a GeoJSON shape and a zoom range: the corridor polygon goes
  in as it is. Offline is billed as monthly users (written confirmation still owed, T1155 Work 4). Past the saved zoom
  the saved tile is stretched. A saved tile is square, so the picture reaches past the corridor up to one tile (about
  3 km at river zoom, 400 m close up): neither engine can cut a picture to a shape. The only clean edge is a fill over
  everything outside the corridor (options B and C), which also covers the drawn map's roads and land shading there.
- **MapLibre GL (web):** no offline store, and Esri's terms forbid keeping its tiles. **After his pick the web keeps
  online satellite only, as today:** nothing to save, so no outlines and no list rows on the web.
- **MapLibre Native (phone fallback):** offline regions with a shape exist, but its satellite is Esri, which may not be
  kept: on the fallback the save button is hidden; saved Mapbox packs are not readable there (the handoff: switching
  back tells the user their saved satellite is gone, never a blank map).
- Every map layer used (a GeoJSON line, a GeoJSON fill, the satellite's zoom range) is drawn the same by both engines;
  these pictures show it on MapLibre. Layers go through `layers.source.json` + `pnpm style:build` (rule 28); the outline
  is `color.ui.accent` ("you chose this"), still downloading `color.ui.faint`, the plain fill `color.ui.basemap.ground`.

**Colouring (his "one colouring path"):** one colouring for the whole screen, chosen by the ground drawn
(`basemapInUse`): where no satellite is drawn (rows 1-2, Today, C's row 4) the map's own colours; once saved satellite
is drawn on screen, the satellite colours (the lines' dark edge, T923) for every line on screen, outside the corridor
too. The fill in B and C sits under the rule lines: their colours are unchanged, on the very ground they are tested on
(`color.ui.basemap.ground`, status-colours-distinct).

**Colour-blind check** (Machado simulation, CIEDE2000): the outline against "Region rules only" blue, light theme:
28.5 normal, 19.5 protan, 18.7 deutan, 25.0 tritan. Dark theme: 14.9 / **5.6 protan** / 10.2 / 26.3, weak for protan.
The outline is a ring 400 m out from the river (and a band under the line when zoomed out), never a line on the river,
and has its own key row; the dark-theme pair still needs a look in the build (`tools/cvd.test.ts`). The cvd theme was
not checked.

## Today
Satellite chosen, no internet: the drawn map, no satellite (rows 1-4). Layers: "Corridors · Close-up photos of rivers.
Download them to use offline. · COMING SOON". Offline maps: regulations, PDF, map; "Satellite by area" has no rows.

## A — Outline always (recommended)
- Map: an outline round every saved corridor at every zoom (a band under the river line when zoomed out). Inside the
  saved zoom the saved satellite as it is, square tiles that may reach past the outline; outside the tiles, the drawn
  map at full strength (roads, land, names). Past the saved detail: the picture stretched. Map key rows: "Satellite
  saved: zoom in to see it" / "Satellite saved" / "Satellite saved: less sharp at this zoom" (review 12-05, plainer; was "less sharp this close"); "Satellite still
  downloading" (grey outline) while one is coming.
- Save (shared with B and C): "Save satellite for offline" on the water's Map tab, under "Show all 5 parts". A window:
  Whole river / Part of it (two ends on the map); Standard / Close-up, each with the same spot's picture; "About 3 MB
  on this device. Parts you already saved are not downloaded again."; Download. List: More > Offline maps, "Satellite by
  area": each corridor's state (Kept / Downloading with a bar and Stop), size, Remove; Storage used includes it.
- Cost **M** (outline S, window M, list S, the two-ends picker M). Risk: low; the picture past the outline in square
  blocks may look odd until the reader knows the outline is what is saved.

## B — Outline always, plain outside
- As A, but while saved satellite is drawn everything outside the outline is one plain ground with the rule lines, water
  and names on it: a clean edge. Roads and land shading outside the corridor are not shown then. Same key rows, same
  save.
- Cost **M**. Risk: medium: the roads to the river disappear outside the corridor when zoomed in offline; the fill is
  remade when a corridor is added or removed (one polygon with holes, fine for tens).

## C — Outline only when hidden
- The outline shows only where the satellite is not drawn: zoomed out, and past the saved detail, where the satellite
  stops (the drawn map comes back) instead of stretching. Inside the saved zoom: satellite with the clean edge of B, no
  outline. Key rows: as A when zoomed out; "Satellite saved: not this close. Zoom out to see it." past the detail.
- Same save. Cost **M**. Risk: medium: B's roads cost, plus the picture vanishing when you zoom in one step too far.

## D — The prototype as sent
- Map: nothing marks saved satellite when zoomed out; satellite in square tiles from close zoom; stretched past the
  detail; no key rows. Save: "Save offline satellite" on the water's Map tab; a sheet: Whole river / A section (drag two
  rings); Standard / High detail (words, no pictures); the size; progress in the sheet. List: "Saved satellite" with
  Show on map / Remove. Plain words throughout (the prototype's "z11–14", "packs" and "Delete" replaced).
- Cost **S-M**. Risk: medium: no answer to his outline ask; no quality pictures (his 12-04 ask "see the quality").

## Recommendation: A
It answers his ask at every zoom (the outline says where the satellite is, zoomed out or in) and keeps the drawn map at
full strength around the corridor, roads included, which an angler needs to reach the water with no signal. It is the
cheapest of the three outline options (no fill to keep up). B and C buy a clean edge by hiding the roads outside the
corridor; C also loses the picture when zoomed in past the detail. D leaves his outline question open.

## The question (dialog-ready; header "Corridors")
How should a saved satellite corridor show on the map, and how do you save one? (On the web nothing is saved; the
pictures show how the phone will work.)
- **A: Outline always (Recommended).** An outline round the saved river at every zoom; satellite inside it, the normal
  map with roads around it; less sharp when zoomed in past what you saved. Save from the river's Map tab, with a
  picture of each detail level; the list is in Offline maps.
- **B: Outline, plain outside.** Like A, but while satellite shows, the map outside the outline goes plain: a clean
  edge, no roads outside. Same way to save.
- **C: Outline only when hidden.** The outline shows only when you are zoomed too far out or in to see the satellite;
  the satellite stops instead of going less sharp; plain outside like B. Same way to save.
- **D: The prototype.** No outline; satellite only when zoomed in close; save from the river's Map tab without
  pictures; Show on map and Remove in Offline maps.

Default while waiting: nothing is built (his rule: proposal first).

## Not verified / not pictured
- Mapbox itself (no Mapbox emulator for this lane; his web-first rule). Pack counts follow Mapbox's table, not a real
  download; MB per tile is unmeasured.
- Only light theme at web 1280. Not shot: dark, cvd, web 900, text scale 1.15 / 1.3. Rows 5-6 are mockups.
- Not pictured: "Part of it" ends on the map, a lake (its corridor would be the shore ring), the failed and
  waiting-for-Wi-Fi rows, the near-the-limit warning, the online-with-outline state, a downloading corridor at river
  zoom.
- In the dev web app, switching to satellite logs "this.expression.interpolationFactor is not a function" in the
  console before any corridor layer is added (seen here; not followed up).
