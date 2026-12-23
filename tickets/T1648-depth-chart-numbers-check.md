# T1648 — Check again: Donnely and Diana depth charts, three wrong deepest figures, no navigation warning

Status: IN PROGRESS — the right numbers of 50 lakes are built, for the one data build; they merge after his yes to the list and the Mac build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1648 | Check again: Donnely and Diana depth charts, three wrong deepest figures, no navigation warning | IN PROGRESS | — | his yes to the list of 50 lakes, the Mac data build, the map lines of Donnely and Diana (T1686), the warning words |

Release: this release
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

## The fix (2026-12-23)
Every chart is matched to its lake (thread of that day: 2,680 charts, by outline, printed place, name and number). Then the depth the
app would show was compared with the chart for 1,331 lakes: 1,274 agree, 34 differ, 23 show none. More causes than this page knew:
a survey filed under another lake's number (Darke's under Munro's, Truda's under Tranquille's), and surveys thrown out for a size
that is typed wrong (Tatlatui, 82 m, shows no depth today).
- New authored file `data/curated/bathymetry/lake_surveys.json`: 50 lakes. A row takes a survey off a lake (`drop`), gives a lake its own (`take`),
  or says what its chart prints (`say`), each with the chart and the reason. `lakes.py` applies it; the facts stage holds it in its key.
- The build stops on a row that is not whole, or that takes a survey the table no longer holds. It counts, and does not stop on, a survey
  to drop that is no longer there (the Province mended it).
- The stage-key guard no longer passes the facts stage as "reads no curated file": it imports all its builders and reads this file.
- No depth is better than a wrong one: Alava says none (35 m is Bolton Lake's), and four lakes lose another lake's survey.

**Left as they are, on purpose:** Paul (73 or 55 m), Lonesome (41 or 34 m), Indianpoint (the chart draws 124 ha, our lake has 514), Clowhom (chart from
before the dam), Campbell and McIvor; Upper Frog and Rose (the lake is only "pretty sure"); Doris, Big Onion, Norbury, Meadow, Fish, McCaffrey, Leeches,
Summit (small differences between two real surveys). Unclear still: Knot, Meziadin, Grizzly, Keane. Nehalliston and Joe's Lake are not in the app.

**Second reader (2026-12-23, an independent agent, all 50 rows):** every deepest figure holds. Mended after it: the share of shallow water. In Tatlatui, Three
Kettle, West and Emmett the survey table holds the deep part as the shallow one (81 % for a lake that is 82 m deep; now 19); Rainbow and Alava now tell none.
Dennis takes its own survey of 1968 whole. About 47 more surveys in the table look the same way round (Buntzen, Sasamat, Nahatlatch, Polley,
Tchesinkut): not looked at one by one, so not touched.

**Not checked:** lakes with no chart, and charts whose printed numbers no machine could read. The numbers were compared with the Province's live
table, not with a built sidecar: the cloud has none.

## What the Mac must look at
- Facts' `report.json`: `match.corrected_by_hand` is 50, or less with `match.corrected_lake_not_here` making up the rest; `match.corrected_drop_not_there`
  names how many of the taken-off surveys were not on their lake (expect 0; tell the cloud the number if not).
- `lake_physical` before and after, by lake: only lakes in the file differ. Read ten: Rainbow 30.2 m, West 25.3, Tatlayoko 209.7, Tetachuck 61.3, Tranquille
  13, Munro 11.3, Darke 8.2, Tatlatui 82, Kains 23.5, Alava none.

## Acceptance
A verdict per lake with a picture. Fixes and the warning's words go to the owner first (ui-change skill for the words).

Depends: —. Not the same as T1352 (colour wedges). Size: S. Owner: yes. Default: nothing changes until he answers.

## Owner
- [x] 2026-12-23 — Is it a bug that some lakes show another lake's depth? (r20-surveys-1) yes: "on this note we also want to match all the bathy map
  pdfs to their lakes. Ideally we do similar to stocking but then compare the pdf content to the actual lakes layer too (you do it) then we create the
  obvious true the pretty sure true and the unsure list of bathy maps to polygon matches. then we can fix the depth issues in facts."
- [x] 2026-12-23 — Is it a bug that 13 lakes show no depth, but the Province measured them? (r20-surveys-2) yes
- [x] 2026-12-23 — Are Anderson Lake's 24 m and Two Lake's 110 m bugs? (r19-outliers-1, r19-outliers-2) yes
- [ ] 2026-12-23 — Say yes or no to the chart lists and to the right depths of the 50 lakes, before they merge.
