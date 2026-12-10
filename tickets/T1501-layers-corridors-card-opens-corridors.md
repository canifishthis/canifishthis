# T1501 — The Layers sheet's Corridors card does what its card says, not open Offline maps

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1501 | Layers → Corridors: a tap shows the saved corridors (like Map / Satellite pick a map), not Offline maps | OPEN | — | owner's reading of the tap, build |

Source: owner 2026-12-09, two phone screenshots (0.12.0 Play internal, versionCode 52), verbatim: "Clicking corridors
goes to offline maps instead".

What the screenshots show (Android):
- Chehalis River → Map → Layers. "MAP" holds three cards: Map ("Works offline"), Satellite ("Photo map · needs
  internet", picked) and Corridors ("Close-up photos of rivers. Download them to use offline.", "1 SAVED"). Map and
  Satellite are choices; Corridors looks like a third choice.
- Tapping Corridors opens "Offline maps": regulations (50.2 MB), the B.C. Synopsis PDF, the Map of B.C. (263.0 MB),
  then "MAP BY REGION" rows. The saved corridor is not in the part shown.

What to do:
1. The card does what it looks like: a choice like its two neighbours (the saved corridors shown on the map, the
   satellite photos offline where saved). The way to the list of saved corridors and their delete is a separate,
   labelled action (e.g. its "1 SAVED" line), not the whole card. If the owner reads the tap otherwise, his word wins.
2. Offline maps lists the saved corridors (name, from-to km, size, delete) so the storage total adds up.
3. `app/packages/ui-native/src/LayersSheet.tsx` (+ its test); phone only: corridors never ship on the web (owner
   12-05). A test of the tap; before/after pictures.
