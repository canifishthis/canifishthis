# T218 — bathymetry: ship depth figures + contours for the already-digitised lakes

Status: OPEN — in the T1296 batch (owner 2026-11-30, "q1) B"): it ships where it adds a lake the Province's vector charts lack. Was POSTPONED (owner 2026-11-05).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T218 | bathymetry: ship depth figures + contours for the 28 already-digitised lakes (OGL-BC layer) | OPEN — in the T1296 batch (owner 2026-11-30) | — | lane D of T1296: the lakes no vector chart covers |
Source: owner 2026-10-27 on T201's research (docs/research/bathymetry.md). The "Bathymetric Maps of Surveyed
Lakes" layer is in the BC Data Catalogue, so it is OGL-BC; no licence email needed.

## Work
- Fetch `WHSE_FISH.BATH_LAKE_BATHYMETRIC_SP` (WFS, EPSG:3005, 137 polygons). It holds 28 waterbodies under 26 names:
  Frog Lakes and South Gataga Lakes are two waterbodies each. Join on `LAKE_FWA_WATERBODY_KEY`.
- Depth figures per lake: `LAKE_MAX_DEPTH_M`, `LAKE_MEAN_DEPTH_M`, `LAKE_VOLUME_CUBM` and survey date/agency. Put them
  in the release's lake slot so they feed the prepared Depth mode (T201).
- Contours: the polygons are depth "slices" (`CONTOUR_DEPTH_M`; 0 = surface; 99999 = a no-data/island slice, so
  drop it). Draw the slice boundaries as lines in the tiles, with the T158 no-access-vs-contour rules. Size diff
  against the T64/T85 budget, though 137 polygons should be small.
- Attribution: OGL-BC line plus "contours generalised; not for navigation". Use the layer's own `KNOWN_LIMITATIONS`
  text.

## Acceptance
Depth mode coloured for the 28 waterbodies. Contours drawn on Fox, Pinchi and Weissener at z12+. Tile size delta
recorded here. One test pins a lake's max/mean depth from the bundle.

Depends: T201 (Depth mode slot), T158 (contour drawing rules). Size: S. Owner: no (licence settled 2026-10-27).
Default: ship all 28; no per-lake review.

## 2026-11-26
The owner says the licence for the Province's vector lake maps is granted (T201); the catalogue still marks this layer
"Access Only", so the credits page cites where his permission is written (T201's open line). Order: second, after
T201's chart card; the matching checks gate it.
