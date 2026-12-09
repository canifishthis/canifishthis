# T1471 — Spot group and Parking marks drawn too small, glyph cut

Status: OPEN — 0.12.1 (owner 2026-12-08: ticket, later)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1471 | Spot group and Parking marks drawn too small, glyph cut | OPEN | — | all (Claude): marks at a readable size, glyph whole |

Source: batch 4 Android proof run, 2026-12-08 (`T1471-files/android-small-marks.jpg`): the spot group mark ("2") and
the Parking "P" draw at about 11 dp, and the glyph is cut at its edge. In today's app; not caused by batch 4.

## Owner (2026-12-08)
- [x] 2026-12-08 — Fix now or later? → "A: Ticket for 0.12.1" (2026-12-08)

## Work
Find why the mark images draw at ~11 dp (image pixel ratio, icon size, or sprite scale) on the phone map; draw them at
the size the map key uses with the glyph whole; pictures on both phones for the owner. Size: S.
