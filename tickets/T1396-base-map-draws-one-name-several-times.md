# T1396 — Base map: one place name is drawn two or three times ("Stave Lake", "Say Nuth Khaw Yum Park")

Status: OPEN — cause found in T1399; left (Claude): label points in the tiles (needs a tile rebuild)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1396 | Base map: one place name drawn two or three times ("Stave Lake", "Say Nuth Khaw Yum Park") | OPEN | — | one label point per feature in the tiles (tile rebuild); a padding fix was tried and reverted |

Release: NEXT update (moved out of T1372 item 11, 2026-12-03).

Source: T1372 item 11 (owner's list and tester feedback, 2026-12-02): "Duplicate base-map labels ("Say Nuth Khaw Yum
Park" twice, "Stave Lake" three times): find the cause, dedupe." The GSD UI-SPEC review (T1395, 2026-12-03) marked it a
bug, not a design item, so it has its own ticket. Related: T1394 (too many tidal-water labels).

## Found (T1399, 2026-12-04)
- Cause: a point label on a polygon is placed once per polygon piece per 512 px tile, and MapLibre drops only labels
  that overlap. A sea area, park or lake cut by tile edges is named once per piece. Every copy is ours (`lake__label`,
  `park__label`, `tidal_water__label`); the base map draws none of these names.
- Tried and reverted: a 190 px `text-padding` below z14 on those layers (a `lake__label_wide` layer for big lakes).
  At z11 it hid the names it meant to keep: Stave Lake, Alouette Lake, "Tidal water" and the park names drew no label,
  because the padding makes a name yield to any label within 190 px, not only to its own copies. Branch
  `feat/ui-sweep-labels` (commit 4b0d3aece) holds it, with a useful spread test.
- The fix: one label point per feature in the tiles (the pipeline's `lake_name` point layer, T1210, carried past z7,
  and the same for tidal water and parks). It needs a tile rebuild, so it is not in T1399.

## Work
1. Reproduce: the Rules and Conditions maps around Stave Lake and Golden Ears Park, web and phone, at the zooms in the
   testers' pictures. Note which layer draws each copy (base-map label, our water label, park label).
2. Find the cause: two layers labelling one feature, one feature split across tiles, or `symbol-spacing` on a line
   label. Fix it at the source (`layers.source.json` or the tile build), never with a per-name list.
3. A test that one feature gets one label in view at those zooms.

## Acceptance
Pictures before and after at the reported places; the test; T1372 item 11 says "moved to T1396".

Depends: nothing. Size: M. Owner: no. Default: one label per feature in view.
