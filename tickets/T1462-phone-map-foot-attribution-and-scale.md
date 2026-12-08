# T1462 — Phone map foot: the credit line is awkward, the scale goes to the top with no background

Status: IN PROGRESS (b012/2) — left (Claude): build option C on both engines, proof

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1462 | Phone map foot: the credit line is awkward, the scale goes to the top with no background | IN PROGRESS (b012/2) | | build C on both engines, proof |

Source: owner 2026-12-07 20:20 MST (batch 2 chat), on an iPhone shot of the Mapbox map foot (credit box "© Mapbox ©
OpenStreetMap © Maxar · Province of BC", the mapbox logo, a white "3 km" scale box, then ☰ / Game fish / Salmon),
verbatim: "this is so busy... the text attribute is awkward. and the scale should instead be at the top with no
bckground maybe."

## Work
1. Make the map foot less busy: the credit line in a lighter form that still meets Mapbox's and the imagery
   providers' attribution terms (the Mapbox logo and the credits must stay reachable; read the terms before choosing).
2. Move the scale to the top, no background (a line and its label, readable over satellite and the plain map).
   Note: the map layout rule (T367/T1202) keeps the top for search and the day only; this would be the owner's
   change to that rule.
3. Pictures first (web first where the web has the same parts, then phone Mapbox), owner's pick, then build on both
   engines where it applies (the web uses MapLibre's own credit and scale controls).

Map screen (batch 3's folders), but the owner put it in batch 2 (below); batch 2's PR says which map-foot files it touches. Size: S. Owner: yes (the pick).

## Owner

- [x] 2026-12-07 — Where T1462 goes → "Batch 2 does it (Recommended)": pictures after batch 1 merges, web first, then phone (2026-12-07, batch 2 chat dialog).
- [x] 2026-12-07 — T1462 look (pictures `T1462-files/`, web first) → "C": mapbox logo at the left, bare credit words at the right of the same foot row; scale at the top under the Today chip, a bare line with a light halo and no box (changes the T367/T1202 top rule; the T1400 scale card goes) (2026-12-07, batch 2 chat dialog).
