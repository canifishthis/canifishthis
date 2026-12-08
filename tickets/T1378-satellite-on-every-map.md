# T1378 — Satellite on every map: a switch on every tab's map and on the spot location picker, or back to the basemap

Status: DONE (32c4c052b, b81121f30, 22a121831, 6f4402729, 093497ec8, 16feed48b, c9aa90573, 61408dc95, e558805d7, d4132f91c, afef6f4f4). Proof: web pictures and both phones (layer-switch and b3-proof walks, n1_pixel_mapbox + n1_iphone_mapbox). Not shot: text scale, dark/colour-blind, the parking picker, the offline picker over a saved corridor (unit logic only).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1378 | Satellite on every map (tabs and the spot location picker) | DONE — the Layers switch on every map: tabs, water map, spot and parking pickers, and a small 28 px button on the Facts small maps (owner) | 32c4c052b, b81121f30, 22a121831, 6f4402729, 093497ec8, 16feed48b, c9aa90573, 61408dc95, e558805d7, d4132f91c, afef6f4f4 | — |

Source: production report 7e481cb78639028b (2026-12-03 03:12 UTC, bug): "Need a way to toggle satellite on all tabs or
auto switch back to basemap if no way to toggle layers"; staging report 89103ae9bb4ca2c3 (2026-12-02 20:44 UTC), second
half: picking a spot on the map needs a satellite view when online, or when a corridor is downloaded.

## Work
1. List every map surface (Map, Conditions, Info, water map, the spot picker) and whether it has the layer switch; find
   how satellite stays on where no switch is.
2. Ask the owner as whole options: A the switch on every map; B satellite follows one app-wide choice, shown on each
   map; C maps with no switch always open on the basemap. Default: A.
3. The spot picker offers satellite online, or offline over a downloaded corridor.

## Acceptance
On every map surface the reader can see and change satellite; the spot picker shows satellite online; emulator shots.
Size: M. Owner: yes (the A/B/C pick).

## Owner
- [x] 2026-12-03 — Satellite on every map: A the layer switch on every map; B one app-wide satellite choice, shown on each map; C maps with no switch always open on the basemap. Default: A. → "Switch on every map (Recommended)" (2026-12-03)
- [x] 2026-12-07 — The Layers switch on the two Facts small maps (Depth map, stream map card): A the same square Layers button inside the map, top right (recommended); B the same button in the card's title row; C no switch, small maps always draw the plain map. → (picture `T1378-facts-map-options.png`) the owner: "a button but much smaller then normal map" (2026-12-07). Built as A's place, drawn 28 px against the rail's 44, press area still 44.

## Surfaces (Claude, 2026-12-07; b012/3 batch 3)
Satellite is ONE app-wide choice (`layerChoice.ground`, the Layers sheet's Map / Satellite). Every map that draws from
`mm.basemap` shows it; a map that is handed no ground never shows it. So "stuck" means: drawn from `mm.basemap`, no Layers button.

| surface | file | drew satellite? | Layers button before | now |
|---|---|---|---|---|
| Map tab, Rules (Standard, Salmon) | BrowseHost -> MapScreen | yes | yes (rail) | yes |
| Conditions tab | BrowseHost -> MapScreen | yes | yes (rail; sheet has "This tab") | yes |
| Facts tab (Runs, Depth) | BrowseHost -> MapScreen | yes | yes (rail; ground + shared switches) | yes |
| A water's Map view | WaterModeHost -> WaterMapView -> MapScreen | yes | NO: stuck on | rail button, the Shell's sheet |
| A water's Facts view: Depth map, stream map card | WaterViews -> DepthMap / StreamMapCard (MiniMap) | yes | NO: stuck on | small button inside the map, top right (owner's pick, below) |
| Spot location picker (add page "pick on the map") | add/PickView -> MapScreen | never (no ground handed) | none | rail button, satellite online or over a saved corridor, own sheet |
| Parking picker (spot edit) | spot/ParkingPick -> MapScreen | never | none | same as above |
| Other small maps: gauge route map, donor map, add-page small maps (SpotStep, CoordsView) | MiniMap, no `basemap` | never (always the plain map) | none | unchanged: they are never satellite, so nothing is stuck |

Every map drawn from `mm.basemap` now has a Layers button.

## Built (b012/3, branch `b3lane/T1378`)
- `shell/MapGround.tsx`: one context the Shell fills (`ground`: the drawn ground, its imagery-failed handler, the saved corridors'
  draw, the ground-only sheet model, the choose handler). `useGroundSheet` gives a picker the ground, the rail's Layers button and its own sheet,
  and tells the Shell it is the map in front.
- Water Map: `onLayers` + `onImageryError` handed to its map (`WaterModeHost`); the Shell opens its one Layers sheet with the ground rows (`infoLayers`).
- Pickers (`PickView`, `ParkingPick`): `{...ground.map}` and `{ground.sheet}`. Their sheet is `groundOnly(layersVM("info"...))`: Map and Satellite, no
  switches (the picker draws no overlays) and no Corridors row (it opens a menu page the picker has no room for).
- Offline satellite in the picker: `CorridorMap` gets `"pick"` (core `corridors.ts`); the Shell's front map is `"pick"` while a picker is open and the picker's
  camera at rest is told to the corridors' scene, so saved satellite counts as "on screen" there as on the browse map.
- No new words: the rail's own "Choose layers", the sheet's own rows. No new look.
- Tests: `shell/MapGround.test.tsx` (the picker draws the app's ground, has the button, is the map in front while open, its sheet holds Map and Satellite
  only, a press chooses through the one choice, its camera reaches the scene, no Shell: no button). `map-props-gate.test.ts` unchanged and passing.
- Walks: `scenarios/layer-switch.mjs` (Android) and `scenarios-ios/layer-switch.mjs` (iPhone), not in `all`.

## Facts small maps (built after the owner's answer, 2026-12-07)
`shell/MapLayersMini.tsx`: the rail's icon and the same Layers sheet (the Shell's, ground rows) at 28 px, inside the map top right (under MapLibre's zoom
stack on the web); the press keeps 44 px by `hitProps`. On both Facts small maps (`InfoPanels` DepthMap, `info/StreamMapCard`); a MiniMap is the same
component on both engines, so the phone's Mapbox map has it too. Test in `shell/MapGround.test.tsx`.
