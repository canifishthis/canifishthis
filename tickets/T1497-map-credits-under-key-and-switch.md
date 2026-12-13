# T1497 — The Mapbox logo and the map credits sit under the key and the mode switch

Status: IN PROGRESS — left (Claude): phone pictures of the credits row and the folded "i", on rc.3; review and merge are done; merged #798 #800 #803 #816 #839

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1497 | the Mapbox logo + credits line under the map key and the Flow/Level/Temp/Change switch, not mid-map | IN PROGRESS | feat/T1497-map-chrome-picks | Claude: phone pictures of the credits row and the folded "i", on rc.3; review and merge are done |

**Built (0.12.1 sweep, lane L2):** Built (PR feat/T1497-map-chrome-picks): the folded credits mark is a drawn one-tone square "i" (`foldMarkColour`: ink on the normal map, flips in dark; white on satellite); the credits row stands under the key and the switch on every map tab.

Source: owner 2026-12-09, on a phone screenshot of the Conditions map (Harrison River, Change mode; 0.12.0 Play
internal, versionCode 52), verbatim: "I think here the attribution and mapbox logo should live under key and the
switching buttons This is for 0.12.1 too".

What the screenshot shows (Android): the Mapbox wordmark and the credits line ("© Mapbox © OpenStreetMap · Province
of BC" plus a cut-off "Fishtoc… water…" chip) float in the middle of the map, above the key box (bottom left) and the
switch row (menu, Flow, Level, Temp, Change). The credits line runs into the logo and off the right edge.
The 0.12.0 Android store shots (12-09 ~18:58) agree: scene 12-cond-change FAILED "a map frame, but the printed
credit line (map-credits-line) is not on the screen". The whole run (12-09 ~19:05, 15 min, from 9217a08fd): ALL 5 map frames
(01-map, 04-salmon, 05-runs, 12-cond-change, 14-split-map) failed the same way; 6 non-map frames passed; 20-help hit
"uiautomator: could not get idle state". The owner's screenshots DO show a printed line on the map, so the line is
drawn but not as the `map-credits-line` view the guard looks for (likely the map's own ornament since T1433). The
new row must be our own view with that testID, so the store shots (T1421) pass from 0.12.1.

What to do:
1. Put the logo and the credits line in one row below the key and the switch, on every map screen (Rules,
   Conditions, Map tab), inside Mapbox's terms (T1421's reading: the logo visible, the credits printed, no tap
   needed) and OSM's attribution guide. One place for it (W46: no second layout per screen).
2. The line fits the narrowest phone (360 dp) and large text, never cut or overlapping (T1435's printed line).
3. Pictures first (web first, owner 12-05; whole options A-D), then the phone; the ui-change skill (AGENTS 34c).
   The store shots (T1421) are retaken after this lands: they must show the new place.

## Owner
- [x] 2026-12-10 — Credits (Q1, pictures of Today / A always shown / B folds to (i) / C solid strip, web 390 and 320x568, branch `proposal/0121-p2`) → "do A but make sure the i looks better then option you sent". A = the credits row under the key and the switch, always shown. Open: which "i" he means (A has none); asked back in round 2.
- [x] 2026-12-10 — Which "i" (Q12) → "B's fold, with a better i". So the credits are B (they show, then fold to an "i" after 5 s or the first press) with a better-looking "i"; the "i" looks come in round 3.
- [x] 2026-12-10 — Folded credits button look (Q21, round 3: A round "i" / B "i Credits" tag / C "©" square, all on a solid fill) → "i dont like solid background on it." None yet: looks without a solid fill come in round 4.
- [x] 2026-12-10 — Folded credits button, no solid fill (Q33, round 4: D outlined round "i" / E bare "i" + halo / F bare "©" + halo) → "it isnt centered or anything maybe i in a square outline?". Round 5: a centred "i" in a square outline.
- [x] 2026-12-10 — Folded credits button (Q40, round 5: A centred "i" in a square outline / B the same in a round outline) → "square but it is too busy with 2 ton..". Square, but one tone only (no light halo around the dark frame); round 6 shows one-tone looks.
- [x] 2026-12-10 — One tone (Q42, round 6: A ink always / B white always / ink with white on satellite) → "Ink, white on satellite (Recommended)". Final: one-tone square "i", ink on the normal map (flips in dark), white when satellite is on; `foldMarkTone` in `chrome.ts` on `proposal/0121-p2` (`?p2fold=g`).
