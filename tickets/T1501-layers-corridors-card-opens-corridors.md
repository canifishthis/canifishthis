# T1501 — The Corridors layer: where satellite is saved, shown only in that layer (dots, outlines, then satellite)

Status: IN PROGRESS — left (Claude): phone pictures of Layers > Corridors (dots, outlines, satellite) on both Mapbox phones, on rc.3; merged #835 #837 #844 #846

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1501 | Layers → Corridors is a map layer of its own: saved corridors as dots, then outlines, then their satellite | IN PROGRESS | — | Claude: phone pictures of Layers > Corridors (dots, outlines, satellite) on both Mapbox phones, on rc.3 |

Source: owner 2026-12-09, two phone screenshots (0.12.0 Play internal, versionCode 52), verbatim: "Clicking corridors
goes to offline maps instead".

What the screenshots show (Android):
- Chehalis River → Map → Layers. "MAP" holds three cards: Map ("Works offline"), Satellite ("Photo map · needs
  internet", picked) and Corridors ("Close-up photos of rivers. Download them to use offline.", "1 SAVED"). Map and
  Satellite are choices; Corridors looks like a third choice.
- Tapping Corridors opens "Offline maps": regulations (50.2 MB), the B.C. Synopsis PDF, the Map of B.C. (263.0 MB),
  then "MAP BY REGION" rows. The saved corridor is not in the part shown.

The owner's spec (2026-12-09, two more screenshots, verbatim): "Showing where a corridor is downloaded is clunky
Should only be able to view where in corridor layer. Which should have the same basemap as the default layer but when
zoomed out show a dot (with grouping for neighbouring items if multiple near by when really zoomed out) then when you
zoom in you get outline if satellite isn't visible yet then when zoom in enough to see satellite you get it in view."
His screenshots: the Rules map (Game fish, 10 km scale), on the default map and on Satellite, draws the saved
corridor as a purple band over the Chehalis River on every layer.

What to do:
1. Saved corridors show ONLY in the Corridors layer (picked in Layers like Map and Satellite); the Map and Satellite
   layers no longer draw the purple band. The Corridors layer uses the default map's basemap.
2. By zoom: far out, one dot per saved corridor, nearby dots grouped into one (a count) when very far out; closer,
   the corridor's outline while its satellite is not yet drawn at that zoom; close enough for the satellite, the
   saved satellite photos in view (offline). The zoom steps follow the satellite's own minimum zoom.
3. The list of saved corridors (see, delete) is a separate labelled action (e.g. its "1 SAVED" line), not the
   whole card.
4. Offline maps lists the saved corridors (name, from-to km, size, delete) so the storage total adds up.
5. `app/packages/ui-native/src/LayersSheet.tsx` (+ its test); phone only: corridors never ship on the web (owner
   12-05). Tests: the band absent on Map/Satellite, dot/cluster/outline/satellite by zoom; phone pictures for the owner.
   Rides with T1500 and T1502 (one satellite flow).

Owner 2026-12-11 (build 53), verbatim: "the layer toggles are still an issue too they still go to the offline maps area for corridors instead of having it show the right layer then having a button below like we discussed in proposals to also go to download satellite."

## Built (2026-12-11)
Corridors is a ground choice like Map and Satellite (`core/layers.ts`); it never opens Offline maps. Only it draws the
saved corridors (`corridorScene` `layer`), on the default map: below z8 a dot each (grouped with a count up to z6), the
outline from z8, the saved satellite inside it from z11 with the plain ground outside. The row below the choices (T1502)
opens the open water's satellite place. Phone only (owner 12-05); the web lists no Corridors row.

## Open for the owner
Answered 2026-12-11: see `## Owner`.

## Owner

- [x] 2026-12-11 — Corridors layer at z11 and up: outside the saved satellite, A: the normal Map basemap / B: the plain ground
  (built, the 12-05 pick B) → "A: normal map outside (Recommended)". The Corridors layer shows the normal Map basemap outside
  the saved satellite, as his "same basemap as the default layer". #837 merges with today's look; A follows in its own PR.
- [x] 2026-12-11 — The zoom steps (a group with its count to z6, dots under z8, the outline from z8, the saved satellite from
  z11; `t1531-questions/Q4-dot-group.jpg`): keep? → "Yes, keep (Recommended)". As built.
- [x] 2026-12-11 — The Layers save button only on a water's Map tab, none on the browse map (`Q5-browse-button.jpg`): keep?
  → "Yes, keep (Recommended)". As built.
