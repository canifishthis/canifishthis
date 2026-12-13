# T1504 — The web map looks like the phone's Mapbox map; its credits may collapse where the licences allow

Status: IN PROGRESS — left (Claude): phone pictures of the Mapbox map and the web map credits line, on rc.3; review and merge are done; merged #816

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1504 | the web map (MapLibre, Esri satellite) drawn like the phone's Mapbox map; a collapsible credits line within the licences | IN PROGRESS | feat/T1497-map-chrome-picks | Claude: phone pictures of the Mapbox map and the web map credits line, on rc.3; review and merge are done |

**Built (0.12.1 sweep, lane L2):** Built in the same PR: credits B (shown, then fold to the "i" after 5 s or the first press on the page; the "i" shows them again; an open card is never folded). Not in this PR: part 1 (the web drawn like the phone's Mapbox map: needs a later wave); the phone has no page-wide first-press fold (the 5 s timer only); Esri's rule on folding "Powered by Esri" is still unread.

Source: owner 2026-12-09, verbatim: "Make webapp powered by eari look like mapbox appearance to keep it consistent.
Also text attribution should be collapsible maybe? Idk what is allowed in license." ("eari" read as Esri.)

1. One look: the web map's base colours, water, labels, satellite treatment and the credits row's place (T1497's
   row under the key and switch) match the phone's Mapbox map, so a screenshot of either reads as the same app. The
   web keeps its own engine and sources (MapLibre, Esri imagery: owner 12-05, web features stay web) and never shows
   the Mapbox logo (no Mapbox data on the web). Self-hosted only (owner 10-29).

2. Collapsing the credits line, what the rules say (read 2026-12-09 by a lookup agent; quotes as fetched):
   - OpenStreetMap (osmfoundation.org/wiki/Licence/Attribution_Guidelines): "You may use a mechanism to
     fade/collapse the attribution under certain conditions": "immediately with a dismiss interaction, for example
     clicking an 'x' in the corner of a dialog"; "automatically on map interaction such as panning, clicking, or
     zooming"; "automatically after five seconds". Then "the user must still be able to find the licence information
     if they look for it, for example from an '(i)' button". But: "The attribution format should not require
     individuals to interact with the map or produced work to see the attribution." So: shown first, then it may
     fold into an (i); never hidden from the start. No logo needed; text "OpenStreetMap", linked to /copyright.
   - Mapbox (docs.mapbox.com/help/getting-started/attribution/): "must display both the Mapbox logo and text
     attribution"; the native SDKs' info button "reveals an attribution panel when tapped"; without it "you must
     include attribution on the map in a text format". Applies to the phone (T1497), not the web.
   - Esri (developers.arcgis.com/documentation/esri-and-data-attribution/): NOT READ (the page returned empty).
     Read it (or Esri's terms) before the web's credits fold: whether "Powered by Esri" and the imagery credits may
     collapse.
   Proposal: the credits line shows when the map opens, folds into an (i) on the first pan/zoom (or after 5 s), and
   the (i) opens it again; same on the phone if Mapbox's rule allows the fold for its text (its logo always stays).

3. Pictures first, web first (owner 12-05), options A-D; the ui-change skill. Rides with T1497 and T1498.

## Owner
- [x] 2026-12-10 — Credits (Q1, pictures of Today / A always shown / B folds to (i) / C solid strip, web 390 and 320x568, branch `proposal/0121-p2`) → "do A but make sure the i looks better then option you sent". A = the credits row under the key and the switch, always shown. Open: which "i" he means (A has none); asked back in round 2.
- [x] 2026-12-10 — Which "i" (Q12) → "B's fold, with a better i". So the credits are B (they show, then fold to an "i" after 5 s or the first press) with a better-looking "i"; the "i" looks come in round 3.
