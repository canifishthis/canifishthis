# T1587 — Storage cuts with small look changes, each shown first (34d)

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1587 | Storage cuts with small look changes, each shown first (34d) | OPEN | — | 34d options in the app (ui-change skill, web first, then phone), owner picks; rc.6 for the data rows |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

## Work (each an option shot from the real screen; T1443 forest chat consulted before any landuse change)
1. Map fonts only for the 13 Unicode ranges labels use: ~-10 MB more than T1585 (a spot name typed in Chinese,
   Arabic or Hindi would draw blank: show it) (`assets.py:52`).
2. Province map streams and lakes simplified at z12 (tolerance 1.5): -6.6 MB; up to ~4.7 m more at z14-16
   (`tippe.py:186`).
3. Basemap `earth` polygons off, the background takes each theme's earth colour: -8.0 MB (`basemap.py:76`, the app's
   runtime style).
4. Coho loader sheets colour-snapped at the phone's size: -2.6 MB of the app (`app/tools/build-coho.mjs`; T852 asked for
   high resolution).
5. Rule-book photos 1200 px, quality 75: -1.4 MB more than T1585 (`synopsis.py:27-30`).
6. Basemap tile buffer to 8 units (-6.3, overlaps): drops landuse pieces: only with the T1443 chat's agreement.
