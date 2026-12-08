# T1462: phone map foot, a lighter credit and the scale at the top (proposal)

Whole options. Nothing is built. The owner picks. Web first, then the phone frame (the same three options on both).

**Pictures are mocks.** The map, controls, tab bar, colours and text are the real web app (MapLibre, dev server, 1280 and
390 wide, light and dark); the credit, scale and "mapbox" parts are drawn over it from the same tokens (`--map-ink`,
`--map-card`, `--map-sub`), 12 px words, square corners. "mapbox" is a plain-text stand-in for the SDK's logo (not the real
mark). `web-now` is the real web foot. `phone-now` is today's phone stack drawn over the 390-wide web map; the owner's iPhone
shot is the true "Now". No device shot, no satellite shot, no 320 / 1.3 text-scale shot were taken.
Files: `web-now|a|b|c[-dark].jpg`, `phone-now|a|b|c[-dark].jpg`.

## Same parts on the web?
Partly. The web draws the plain "©" (opens the credits card), the scale, and Esri's badge on satellite; it has no Mapbox
logo, no boxed credit line (that is phone-only, T1435) and no (i). So the credit change is smaller on the web (words or
(i) in place of the "©"); the scale change is the same on both. Code: `MapCredits.tsx`, `PrintedCredit.tsx` (phone line),
`chrome.ts` (`footRow`), `web/controls.css` + `web/useMapInstance.ts` (web scale), `native/ScaleBar.tsx` (phone scale).

## Terms (read 2026-12-07; the fetch tool returned the text, pages not read whole)
- Mapbox, https://docs.mapbox.com/help/dive-deeper/attribution/ : "You may not style the Mapbox logo." / "we require the
  Mapbox logo to appear on our maps"; the (i): "If you decide not to use it, you must include attribution on the map in a
  text format." with "(c) Mapbox" linked to https://www.mapbox.com/; "You can adjust the font color and size of the
  attribution to match your theme, but attribution must be legible." Also (T1435, https://docs.mapbox.com/help/getting-started/attribution/):
  text has at least (c) Mapbox, (c) OpenStreetMap and "Improve this map"; Satellite adds "(c) Maxar" linked to
  https://www.maxar.com/. Not said: whether the words may be shortened (keep them whole); whether the links must be live
  on the printed line itself (today they are one tap away, in the credits card; open risk since T1435).
- OpenStreetMap, https://osmfoundation.org/wiki/Licence/Attribution_Guidelines (as quoted in T1435): legible, "should not
  require individuals to interact with the map ... to see the attribution"; ODbL wording "(c) OpenStreetMap contributors".
  A tap-only (i) is weak for this; the repo's 5-second startup line (`STARTUP_CREDIT`) covers the first view only.
- Maxar via Mapbox: covered by the Mapbox sentence above (satellite only).
- Province of BC: the repo cites OGL-BC (`LICENCES.oglBc`, `credits.ts`; the credit names the Province and links the
  licence in the card). I did not re-read the licence text here; the repo's note is what I rely on.
- The scale has no attribution term. Repo rule it touches: T367 / T1202 keep the top for search and the day only; this
  is the owner's change to that rule. Also T1400: the scale's card was added so a gauge label ("1.4x today", a map
  symbol) cannot run under the ruler; with no background a label can sit under it (halo only), the owner's trade.

## Options (the scale: a ruler line and label, no box, paper halo; the credit: lighter)
- **A (Recommended).** Foot: the logo and the credit words in one row, words bare (no box), 12 px, halo, two short lines
  right of the logo (web: one line at the left). Scale: top, on the day row, right end beside the rail. Terms: Mapbox ok
  (logo untouched, text on the map, size/colour ours); OSM ok (printed, no tap). Reason: the least change to what is
  allowed, the foot goes from four stacked parts to one row. Files: `PrintedCredit.tsx` (drop card), `chrome.ts`
  `footRow`, `native/ScaleBar.tsx`, `web/controls.css` and `MapCredits.tsx` (web words), the phone/web top row in the Shell.
- **B.** Foot: the logo and the SDK-style (i) next to it; the words live in the credits card. Scale: top, centred under
  the search bar. Terms: Mapbox ok (their own button pattern); OSM weak (needs a tap; first view only by the startup line).
  Quietest picture. Reverses the owner's 2026-12-06 pick (printed line) made for the OSM reason. Files: `View.tsx`
  `MAPBOX_CREDITS` (`sdkButton` back on), `chrome.ts`, `ScaleBar.tsx`, the top row.
- **C.** Foot: the logo at the left, the credit words bare at the right edge of the same row. Scale: top, under the day
  chip, left. Terms as A. Frees the logo's side, but words at the far corner are read apart from the logo. Files as A.
- **Now.** boxed credit line, logo, white scale box, then the key row.

Question for the owner: A (Recommended), B, C, or Now; and whether the scale may leave the foot for the top (T367 / T1202).
