# T1396 — Base map: one place name is drawn two or three times ("Stave Lake", "Say Nuth Khaw Yum Park")

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1396 | Base map: one place name drawn two or three times ("Stave Lake", "Say Nuth Khaw Yum Park") | OPEN | — | reproduce on staging web and phone; find the cause (label layers, tile splits, symbol spacing); fix with a test |

Release: NEXT update (moved out of T1372 item 11, 2026-12-03).

Source: T1372 item 11 (owner's list and tester feedback, 2026-12-02): "Duplicate base-map labels ("Say Nuth Khaw Yum
Park" twice, "Stave Lake" three times): find the cause, dedupe." The GSD UI-SPEC review (T1395, 2026-12-03) marked it a
bug, not a design item, so it has its own ticket. Related: T1394 (too many tidal-water labels).

## Work
1. Reproduce: the Rules and Conditions maps around Stave Lake and Golden Ears Park, web and phone, at the zooms in the
   testers' pictures. Note which layer draws each copy (base-map label, our water label, park label).
2. Find the cause: two layers labelling one feature, one feature split across tiles, or `symbol-spacing` on a line
   label. Fix it at the source (`layers.source.json` or the tile build), never with a per-name list.
3. A test that one feature gets one label in view at those zooms.

## Acceptance
Pictures before and after at the reported places; the test; T1372 item 11 says "moved to T1396".

Depends: nothing. Size: M. Owner: no. Default: one label per feature in view.
