# T1649 — Check again: falls and dams of side creeks listed on the main river

Status: PARTIAL — left (Claude): compare the last full 1.1.0 data build with expected-change.csv

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1649 | Check again: falls and dams of side creeks listed on the main river | PARTIAL | 46638babe | left (Claude): compare the last full 1.1.0 data build with expected-change.csv |

Release: this release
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
- Fraser River km 11 dam: its record says Crescent Slough (100-006000). Perhaps a flood gate. (This line named FISS 32711 on
  Tilbury Slough until 2027-01-02: that is another point, which the app gives to no water.)
- Helmcken Falls says 14 m (FISS 23526: 13.7 m). Published height: 141 m.
- Allendale Lake Dam (D220102-00) and Clark Meadows dam (D220121-00) are "Decommissioned" in the live dam layer now.

## Result of the check (2026-12-22, by a second agent that went row by row)
It holds for most rows, but 89 was not the right number. **70 are on the wrong river (43 sure, 27 likely), 16 are right, 3 are
unclear** ([one verdict per row](T1649-files/obstacles-on-wrong-stream.csv)). After taking out four the app does not list (20041, 21241,
21607, 29170) and one double (19108 and 29051 are one row), 84 rows are left, **65 of them wrong**.
- The right ones: an old code for the same stream (Ryan, Wasp, Goose, Bird), a wrong survey code (Mission Creek dam 33777,
  Hamilton Creek dam 27630, Seven Mile 25622, Hibbard 26051), falls mapped on the river itself (Framstead, Nanaimo, Trent), and the
  five with the same name.
- The list missed some: 19636 (Chilliwack, in the table above) and 19 others that differ from their code. Those 19 have no verdict.
- Map marks: all 89 stand within 2 m of the surveyed place. Three labels name the wrong river (27630, 25622, 33777).
- "There is a dam on this river" shows on 18 of the 23 dam rows' pages, 16 of them for a wrong dam. Taking that dam away
  clears the sentence on 7: Hope Slough, Chilliwack Creek, Coldwater, Salmon, Alouette, Saar and Bulkley.

The rule tried on paper, on all 6,447 falls and dams:

| | Look within 300 m | Within 100 m only |
|---|---|---|
| Moves to another line | 725 | 459 |
| Moves to or from another water in the app | 429 | 311 |
| Wrong rows it moves (of 70) | 59 | 46 |
| Known wrong moves | 6 | 5 |
| Doubtful moves | 15 | 7 |

Of 35 moves picked at random, 32 were right, 2 wrong and 1 unclear. 100 m is safer, 300 m repairs more. Either one needs two
guards, not tested yet: keep the river when its name already matches the survey, and refuse a river that drops less than the
falls. Points at a creek mouth can still get a wrong km (Seton Dam is 3.8 km up the Seton River).

## The fix (owner 2027-01-02, findings page, card hunt3-screens-fraser-dam: "Yes, fix it")
The card: "With the next data build, take out the 65 dams and falls already proven to be on the wrong river, and the Fraser's at
km 11.2." No rule was built: `pipeline/atlas/water_facts/wrong_river.py` lists 59 points (58 rows), and the facts stage leaves
them out. They are not moved to their own creek, and the map's marks stay.
- **Build step:** facts, then deliver. No atlas, reach or tiles.
- **Named by kind and place, not by FISS number:** the Province numbers the points again with a new download. Most are one higher
  in the file of 2027-01-02 than in the list above. A listed place the source no longer holds stops the build.
- **What changes:** [58 rows on 52 waters](T1649-files/expected-change.csv), made with the real builder on the Province's files of
  2027-01-02 and staging's waters (r-320ad7c78d1a). Without the list it gave all 78 `falls` and 41 `dams` rows staging has on
  these waters. OSM and the habitat model could not be read there.
- **Two rows change instead of going:** Ksi Gingolx km 42.8 says 6 m, not 8 (another survey point of the river itself), and
  Sandcut Falls loses its 6 m.
- **The dam sentence** goes on eight pages: Alouette, Bulkley, Chilliwack Creek, Coldwater, Fraser, Hope Slough, Saar and Salmon
  (gnis:20525). The last two columns say it per fish.
- **Eight rows stay** (owner 2027-01-02, asked "is it okay to remove the 14 with good evidence and keep the 8 uncertain ones for
  now?": "Yes for false alarm."). 22 of the 65 rows were "likely" in the check, 43 "sure". A second look found good evidence for
  14 of the 22. The other 8 stay on their river: falls on Champion, Tillicum, Canyon, Dunsmuir and Doris creeks, dams on Keogh
  River, Eneas Creek and Pemberton Creek.
- **On the Mac, 2027-01-02:** facts and deliver with the longer list (66 rows, these 8 among them) changed those 66 rows and
  nothing else. The list of 58 was not built there.
- Not checked by anyone: the 19 others that differ from their code, Chilliwack km 9.4 (40 m falls) among them.

## Check (done, except where the result says so)
1. Go through the 89 rows on a map; 16 were matched by name and height only and may be another point.
2. Check the mark on the map as well: it stands at the surveyed place, so only the river list should be wrong.
3. Test a rule on paper: take the line whose `WATERSHED_CODE_50K` matches the FISS code within 300 m, else the nearest.
   Count what moves, and what moves wrongly.

## Acceptance
The new sidecar differs from the old one in `falls`, `falls_osm`, `dams` and `reach` as expected-change.csv says, and nowhere else
(beside what PR 1637 moves). Before the fix: A verdict per row and the count for the rule, shown to the owner before any build.

Depends: —. Size: S for the check, M for a fix (needs a data build). Owner: answered 2027-01-02.
