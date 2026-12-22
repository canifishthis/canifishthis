# T1648 — Check again: Donnely and Diana depth charts, three wrong deepest figures, no navigation warning

Status: OPEN — checked again 2026-12-22, it holds and 10 more were found; no fix before the owner decides

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1648 | Check again: Donnely and Diana depth charts, three wrong deepest figures, no navigation warning | OPEN | — | the owner decides on the fix and the warning words |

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

## Result of the check (2026-12-22, by a second agent that looked at the charts)
All five lakes hold. The live survey table has the same numbers as our copy, so the Province has corrected none of them.
Tatlayoko is not a feet mix-up: its latest survey covers only part of the lake (its chart says 688 ft, 209.7 m).

**10 more lakes with a wrong "Deepest"** ([all verdicts](T1648-files/depth-verdicts.csv)):

| Lake | App | Chart | Why |
|---|---|---|---|
| Tetachuck | 201 m | 61.3 m | feet stored as metres; the largest error |
| Kains | 11 m | 23.5 m | a later, smaller survey entry replaced the full one |
| Whitley | 1.5 m | 11.6 m | same |
| Friendly | 4.2 m | 15.8 m | same |
| Fletcher | 6.5 m | 12.2 m | same |
| Cultus (Baldwin) | 6 m | 11.3 m | same |
| Frisken | 6 m | about 11 m | same |
| Punti | 10.1 m | 16.2 m | the survey entry disagrees with its own chart |
| Three Kettle | 4.2 m | 19 m | same |
| Emmett | 9 m | 15 m | same |

- The second cause is ours to choose: `pick_latest` (`lakes.py`) takes the newest survey, even a wetland note or a winter sample.
- Unclear: Knot, Paul, Meziadin, Grizzly Lakes, Red, Keane.
- Map lines: of the 498 sheets with lines, only Donnely and Diana have the wrong unit or scale. A few single odd lines (Hobson 169,
  Ghost 71) were not compared.
- The warning: 2,610 of 2,680 charts print it, and no such words are in the app's source.
- How far this goes: 2,995 lakes show a deepest figure and 2,063 of them have a chart. About 1,717 agree by machine reading only. All 187 that
  disagreed were looked at. 932 lakes have no chart, and differences under about 1.3 times are not listed.

## Check (done, except where the result says so)
1. Open the five charts beside the app's map and Facts page.
2. Look for more survey depths typed in feet: compare each survey's deepest figure with its printed chart. The audit could
   read 1,177 of 2,680 charts by machine; its text is scanned, so confirm by eye (Echo Lake "75" is really 7.5).
3. Check whether the three figures are corrected in the live survey table.

## Acceptance
A verdict per lake with a picture. Fixes and the warning's words go to the owner first (ui-change skill for the words).

Depends: —. Not the same as T1352 (colour wedges). Size: S. Owner: yes. Default: nothing changes until he answers.
