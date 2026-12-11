# T1532 — The Mapbox logo and credits sit above the cards at the map's bottom, tight in the corner

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1532 | Mapbox logo + credits fall under the bottom info cards (Facts runs card and similar); on Facts the credits sit an odd distance from the corner | OPEN | — | all |

Source: owner 2026-12-11, testing build 53 (0.12.0-pr818.1, Play internal), verbatim: "the mpabox and attribution icons fall below the info cards at bottom of maps like under the runs facts
card or simialr." and "the text attributiuoin on the map in facts is not in the corner it is kind of an awkward
distance from the coprner and it looks goofy."

What to do: the logo and credits (`MapCredits.tsx`, T1497/T1504) are placed from the map's visible bottom, so a
card over the map pushes them up, never covers them; on every map (Map tab, Facts, Conditions, gauge, spots) they sit
`MAP_EDGE` from the corner. Both engines. Proof: pictures of each map with its card open, phone and web.
