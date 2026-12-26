# T2028 — A gauge's share picture is drawn when its reading is long

Status: DONE — merged 2026-12-26 (dce32b221, PR 1436)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2028 | A gauge's share picture is drawn when its reading is long | DONE | dce32b221 | — |

Release: this release
Affects: web app

Source: the Mac's staging run of 2026-12-26 from main 798ed8b7d: 6 of 456 pictures failed ("undefined is not iterable", `raster.ts`): 07FC003, 08NM146, 08NM242,
08LB024, 10CD003, 08NM241. Since T2001 a small flow is written "0.0006", so "0.0006 m³/s" is 580 px in the big figures and its column is 490. It was cut with "…",
which the face of figures does not hold, nor "?". The same fault waited for any flow of 10,000 m³/s or more. Not live: production runs without T2001.

## Owner
- [x] 2026-12-26 — "The Mac chat sent you a note too in cloud note"

## Built
- `card.ts` `valueFaces`: a reading is never cut. It is whole in the big figures where it fits; else the number is in them and the unit beside it in the text's size;
  a longer number is whole in the title's face.
- `raster.ts` `text`: a letter that a face without "?" does not hold is left out and told in the run's report, and the picture is drawn.

## Checked
- Pictures drawn and looked at for 0.0006, 0.000004 and 12345 m³/s and a level of 1234.56 m. Two new tests; each fails without its change.
- Not checked: the six gauges' own files on staging. The Mac's next feeds run says so.
