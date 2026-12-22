# T1649 — Check again: falls and dams of side creeks listed on the main river

Status: OPEN — check again first; no fix before the owner has seen the check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1649 | Check again: falls and dams of side creeks listed on the main river | OPEN | — | check the 89 rows, then propose a rule that reads the survey's stream code |

Release: future
Affects: data

Source: accuracy audit of launches, depth charts and obstacles, 2026-12-22, on staging release r-82fc4a03690c (report:
https://claude.ai/artifact/XmXM15m1UDwWGhmraoiAr4). Owner, 2026-12-22, verbatim: "these should at least become tickets to check
again. like reserves might be wrong."

## What the audit found
"Along the river" on the Facts page gives each FISS falls or dam to the nearest FWA line within `SNAP_M` (100 m,
`pipeline/atlas/water_facts/barriers_fwa.py`). The FISS record carries its own stream code (`NEW_WATERSHED_CODE`), which is not
read. Near a mouth the nearest line is often the big river. 89 rows disagree with their code:
[the list](T1649-files/obstacles-on-wrong-stream.csv). About 69 are well supported, 15 rest on the code alone, and 5 have a
survey name equal to the app's river (Inwood, Red Canyon, John Brown, Cow, Yellowlake), so those may be right.

| River page | Listed | FISS says |
|---|---|---|
| Chilliwack River km 9.4 | 40 m falls | 19636, an unnamed side creek |
| Fraser River km 329 | 10 m dam | 33535, Seton River |
| Quesnel River km 23 | 20 m falls | 31625, Deacon Creek |
| Clearwater River km 13.9 | 60 m falls | 33483, Spahats Creek |
| Bulkley River km 194.6 | dam, 10 m falls | 33353 and 32884, Aitken Creek |

A wrong dam also brings the line "There is a dam on this river. Fish may not get past the dam." (Bulkley).

Beside it, other causes:
- Fraser River km 11 dam: FISS 32711 names the Fraser, but the point is on Tilbury Slough. Perhaps a flood gate.
- Helmcken Falls says 14 m (FISS 23526: 13.7 m). Published height: 141 m.
- Allendale Lake Dam (D220102-00) and Clark Meadows dam (D220121-00) are "Decommissioned" in the live dam layer now.

## Check
1. Go through the 89 rows on a map; 16 were matched by name and height only and may be another point.
2. Check the mark on the map as well: it stands at the surveyed place, so only the river list should be wrong.
3. Test a rule on paper: take the line whose `WATERSHED_CODE_50K` matches the FISS code within 300 m, else the nearest.
   Count what moves, and what moves wrongly.

## Acceptance
A verdict per row and the count for the rule, shown to the owner before any build.

Depends: —. Size: S for the check, M for a fix (needs a data build). Owner: yes. Default: nothing changes until he answers.
