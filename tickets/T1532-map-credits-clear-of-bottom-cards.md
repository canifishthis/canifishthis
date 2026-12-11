# T1532 — The Mapbox logo and credits sit above the cards at the map's bottom, tight in the corner

Status: IN PROGRESS — 0.12.1: PR fix/T1532-map-credits-key; left (Claude): merge, phone pictures on the internal rc

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1532 | Mapbox logo + credits fall under the bottom info cards (Facts runs card and similar); on Facts the credits sit an odd distance from the corner | IN PROGRESS | fix/T1532-map-credits-key | merge (Claude) |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "the mpabox and attribution icons fall below the info cards at bottom of maps like under the runs facts
card or simialr." and "the text attributiuoin on the map in facts is not in the corner it is kind of an awkward
distance from the coprner and it looks goofy."

What to do: the logo and credits (`MapCredits.tsx`, T1497/T1504) are placed from the map's visible bottom, so a
card over the map pushes them up, never covers them; on every map (Map tab, Facts, Conditions, gauge, spots) they sit
`MAP_EDGE` from the corner. Both engines. Proof: pictures of each map with its card open, phone and web.

## Built (fix/T1532-map-credits-key)
- The credits row (logo, Esri badge, words or their "i") is lifted by the part of the map's foot UNDER the floating line
  (`creditsLift` in `FootLine.tsx` = foot height less line height; `MapProps.creditsBottom`, both engines). It lands in the room the
  line keeps for it (T1497: under the key and the switch) whatever card hangs under the line: the Facts runs card, the Conditions day
  tiles. Under Depth the row stays under the switch (the room T1301 keeps for Runs), so nothing jumps on a switch.
- A small map (`creditsChip`: Facts, gauge) no longer keeps 60 px at the right for the dropped ⤢ (T1507): the mark stands MAP_EDGE (16)
  from the right and from the bottom (`footRow` `corner`).
