# T1648 — Check again: Donnely and Diana depth charts, three wrong deepest figures, no navigation warning

Status: OPEN — check again first; no fix before the owner has seen the check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1648 | Check again: Donnely and Diana depth charts, three wrong deepest figures, no navigation warning | OPEN | — | check the charts by eye, then ask the owner about the fix and the warning words |

Release: future
Affects: data, both apps

Source: accuracy audit of launches, depth charts and obstacles, 2026-12-22, on staging release r-82fc4a03690c (report:
https://claude.ai/artifact/XmXM15m1UDwWGhmraoiAr4). Owner, 2026-12-22, verbatim: "these should at least become tickets to check
again. like reserves might be wrong."

## What the audit found
Map lines (compared with the printed chart PDFs, `bc/bathymetry_pdfs/<sheet>.pdf`):
- **Donnely Lake**, sheet 00095401, wbk:329354723: our lines say 58 to 641 m. The printed chart says 3 to 33 m, deepest
  35.5 m. The numbers in the Province's vector file are wrong; the steps match 11 lines of 3 m.
- **Diana Lake**, sheet 00302001, wbk:329679835: the printed chart is in feet (scale bar in feet, deepest 104'). The vector
  file says metres, so a 100 ft line is drawn as 100 m.

"Deepest" on the Facts page (from the Lake Inventory Surveys, not from the lines):
- **Rainbow Lake**, wbk:329679834: 99 m. Sheet 00201601 prints 99'. The average depth is in feet too.
- **West Lake**, wbk:329197065: 83 m. Sheet 00222701 prints 83 FT. The average depth is in feet too.
- **Tatlayoko Lake** (Telhiqox Biny), wbk:329182794: 44.2 m, while its own chart has a line at 198 m (650 ft).

Words: the printed charts opened in the audit say "do not use this map for navigational purposes". The app says the
chart's year and has no such warning. `docs/research/bathymetry.md` planned one.

## Check
1. Open the five charts beside the app's map and Facts page.
2. Look for more survey depths typed in feet: compare each survey's deepest figure with its printed chart. The audit could
   read 1,177 of 2,680 charts by machine; its text is scanned, so confirm by eye (Echo Lake "75" is really 7.5).
3. Check whether the three figures are corrected in the live survey table.

## Acceptance
A verdict per lake with a picture. Fixes and the warning's words go to the owner first (ui-change skill for the words).

Depends: —. Not the same as T1352 (colour wedges). Size: S. Owner: yes. Default: nothing changes until he answers.
