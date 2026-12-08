# T1435 — The phone map's Mapbox logo and a text credit line look good together

Status: DONE — the printed credit line on main (ba5929ab4); small maps: the owner keeps them without a scale (2026-12-07)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1435 | The phone map's Mapbox logo and a text credit line look good together | DONE | ba5929ab4 | — |

Source: owner 2026-12-06: "also for the mapbox watermark we need a text attribute too like we currently have. could
we make the mapbox + attribute look better together? maybe change the mapbox text to have a different look etc? idk
what is allowe dbut we want it to look nice together."

## Today
- A Mapbox map (every phone map since T1433) draws the SDK's own logo bottom left above the scale (T1411 step 1, #600)
  and the SDK's own (i) credit button (T1431 / T1420, `MAPBOX_CREDITS.sdkButton`, `app/packages/map/src/chrome.ts`).
  Our © text chip (`MapCredits`) is not drawn there, so the map shows no credit words until (i) is tapped.
- The web (MapLibre, Esri) keeps our © chip and its text.

## What done looks like
- First, what is allowed, cited (URL + sentence) in this ticket: Mapbox's attribution guide says "You may not style
  the Mapbox logo"; what it allows for the text credits (© Mapbox, © OpenStreetMap, "Improve this map", the imagery
  credit while satellite is drawn), and whether our own text may replace the (i).
- Options A-D, each a whole look of the logo + text line (and the scale), on `n1_pixel_mapbox` and `n1_iphone_mapbox`,
  light and dark, map and satellite, with "Today" beside them; recommended first. Phone only: the web has no Mapbox logo.
- After the pick: build it on the phone map, proved on both phones; the store shots (T1421) follow it.

## Proposal (2026-12-06)
- Terms read and cited, options A (recommended), B, C and the question: `tickets/T1435-files/proposal.md`. The fetch tool summarised
  the Mapbox pages; not read in full. Pictures made (`T1435-options.png`); the owner picked A on 2026-12-06.

## Owner
- [x] 2026-12-06 — the logo + text credit look, from options A-D (after the terms are read).
  → 2026-12-06 (dialog, after `T1435-options.png`: Today, A printed line, B bare words by the logo, C (i) + printed line, D keep Today): "A printed line (Recommended)" — A: a card above the logo row reads "© Mapbox © OpenStreetMap · Province of BC", the SDK (i) goes, the line opens the credits.

- [x] 2026-12-06 — the owner, added: "Also make sure scale and attribution + watermark are done proper on these small maps too like this gauge and facts maps". Small maps: the gauge map (GaugeTrace), the Facts map (StreamMapCard), the water Map tab map (WaterMapView = the full map). Findings below under Built.
  → 2026-12-07 (dialog, after a web sheet of the gauge and Facts maps on the Vedder River: Today = D no scale, A the
  scale in both maps' foot row, B the gauge map only (recommended), C a short scale top left): "D: Keep today". The
  small maps keep the Mapbox logo and the printed credit line (built here) and draw no scale, as T1297 chose.

## Built (2026-12-06)
- `MAPBOX_CREDITS = { logo: true, sdkButton: false, line: true }` (`native/mapbox/View.tsx`); `footRow(..., { line })` drops the credit button (scale 14 px after the logo); `PrintedCredit.tsx` draws the card (12 px words, wraps whole, grows to 1.3, 44 px press); words in core `MAP_CREDIT_LINE_WORDS` (streets, satellite adds Maxar), pinned whole. Web unchanged.
- Tests fail if the (i) returns (`footrow-place`, `adapter-contract`) or the words change (`uiWords`, `MapCredits.render`); mutated both to prove.
- Pictures: `T1435-files/credits-line-*.jpg`.
- Mapbox's attribution page (https://docs.mapbox.com/help/getting-started/attribution/, fetched and read 2026-12-06) says: "The text attribution contains at least three links: © Mapbox, © OpenStreetMap and Improve this map."; "You must properly attribute and link Mapbox and OpenStreetMap when using the Mapbox Streets tileset."; "If you decide not to use it, you must include attribution on the map in a text format."; and for Satellite "you must also include © Maxar as a link to https://www.maxar.com/". With the (i) off, our credits card therefore carries those links as links on BOTH grounds (`credits.ts` `MAPBOX_LINE` on streets, the imagery line on satellite). The printed line on the map is text that opens the card; whether Mapbox accepts links one tap away is the open risk (the page asks for the text "on the map"; it does not say the links must be live on the line itself).
- Review fixes: the card's foot stands on the row (never a layout input of the 44 px press, a hit slop), the line height grows with the text to 1.3, the words and links are tested by behaviour.
- Mutation proof: `sdkButton: false` to `true` in `native/mapbox/View.tsx` failed `tools/footrow-place.test.ts` and `adapter-contract.render.test.tsx` (the SDK button handed on); "© OpenStreetMap" to "© OSM" in `core/src/uiWords.ts` failed `uiWords.test.ts` and `MapCredits.render.test.tsx`.
- Phone proof (2026-12-06, on the fixed code, reinstall only): Android `n1_pixel_mapbox` and iPhone `n1_iphone_mapbox`, scenarios `credits-line` / `credits-line-ios` both PASS. Pictures in `T1435-files/`: `credits-line-android-*.jpg` (light map, card open, text 1.3, light satellite) and `credits-line-ios-*.jpg` (light map, card open, light and dark satellite), cut to 420 px JPEG for the docs pictures budget; dark map shots and other frames were not kept. The SDK (i) is gone on both; the line shows above the logo and scale. Not shot: widths 320 / 390, cvd, iOS text scale.
- Small maps (owner words above): the water Map tab map is the full map (MapScreen: logo, scale, printed line, as the main map). The Facts map (StreamMapCard) is bare with `creditsChip`: logo and printed line show; the line now wraps inside the map's own width (`mapWidth`, the map's measured width), not the window's. The gauge map (GaugeTrace) was bare WITHOUT `creditsChip`: it drew the Mapbox logo and no credit words (and on the web nothing), so it now passes `creditsChip` (the web's gauge map then also gets the (c) chip, as the Facts map has). The SCALE: bare maps draw none by an earlier owner choice (T1297: "a scale bar ... over it" cover the pins); showing one on small maps is a look change, so it is a question for the owner, not built here.
- Small-map proof (2026-12-06, scenarios `credits-small` / `credits-small-ios` PASS, both phones): the Facts map shows the Mapbox logo and the printed line inside the map's own width, clear of the + / - stack: `T1435-files/credits-small-android-facts.jpg`, `credits-small-ios-facts.jpg`. The gauge map shares the same `MiniMap` path and now passes `creditsChip`; not shot on a device.
