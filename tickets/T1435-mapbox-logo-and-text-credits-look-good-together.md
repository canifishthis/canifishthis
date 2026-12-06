# T1435 — The phone map's Mapbox logo and a text credit line look good together

Status: OPEN — filed 2026-12-06; for 0.12.0 (T1411); proposal first (pictures, options A-D), nothing built before the pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1435 | The phone map's Mapbox logo and a text credit line look good together | OPEN | — | terms read and cited (`T1435-files/proposal.md`); options A-C written; LEFT: the pictures on both phones, then the owner's pick |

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
  the Mapbox pages; not read in full. Pictures not yet made; the commands are in the proposal.

## Owner
- [x] 2026-12-06 — the logo + text credit look, from options A-D (after the terms are read).
  → 2026-12-06 (dialog, after `T1435-options.png`: Today, A printed line, B bare words by the logo, C (i) + printed line, D keep Today): "A printed line (Recommended)" — A: a card above the logo row reads "© Mapbox © OpenStreetMap · Province of BC", the SDK (i) goes, the line opens the credits.
