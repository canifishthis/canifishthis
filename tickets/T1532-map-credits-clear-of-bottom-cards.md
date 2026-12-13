# T1532 — The Mapbox logo and credits sit above the cards at the map's bottom, tight in the corner

Status: IN PROGRESS — left (Claude): phone pictures of the map key and credits spots on Facts, Conditions and Rules, on rc.3; merge is done; merged #839

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1532 | Mapbox logo + credits fall under the bottom info cards (Facts runs card and similar); on Facts the credits sit an odd distance from the corner | IN PROGRESS | fix/T1532-map-credits-key | Claude: phone pictures of the map key and credits spots on Facts, Conditions and Rules, on rc.3; merge is done |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "the mpabox and attribution icons fall below the info cards at bottom of maps like under the runs facts
card or simialr." and "the text attributiuoin on the map in facts is not in the corner it is kind of an awkward
distance from the coprner and it looks goofy."

What to do: the logo and credits (`MapCredits.tsx`, T1497/T1504) are placed from the map's visible bottom, so a
card over the map pushes them up, never covers them; on every map (Map tab, Facts, Conditions, gauge, spots) they sit
`MAP_EDGE` from the corner. Both engines. Proof: pictures of each map with its card open, phone and web.

## Built (fix/T1532-map-credits-key)
- The credits row (logo, Esri badge, words or their "i") stands over the map's foot on both engines (`MapProps.creditsBottom`, set by
  `creditsBottom` in `FootLine.tsx`). On a phone or tablet that is the whole foot: since T1534 A the bar is docked at the bottom and the
  Facts runs card, the Conditions day tiles and the open key stand over it, so the row rises over all of them and is never under a card.
  On a desktop the foot is the bar alone (its cards float over the map, T904), so the row stands over the bar and keeps the map's corner.
- The row never rises past a ceiling `MAP_EDGE` under the top controls (`creditsCeiling`: the bar, the corner, the scale at the reader's
  text size, `scaleFoot`; and the rail, so the row's "i" is never under Layers). An open key that would push it higher is capped (`keyCardMax`): the card keeps its frame and scrolls
  inside, so its words stay whole. Found at text 1.3 with the Conditions Flow key open, where the Mapbox logo stood on the scale bar.
- A small map (`creditsChip`: Facts, gauge) no longer keeps 60 px at the right for the dropped ⤢ (T1507): the mark stands MAP_EDGE (16)
  from the right and from the bottom (`footRow` `corner`).
