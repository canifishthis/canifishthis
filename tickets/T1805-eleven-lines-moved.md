# T1805 — Eleven river lines move to the place the evidence shows

Status: IN PROGRESS — built 2026-12-24, waits for the data build and the Mac test.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1805 | Eleven river lines move to the place the evidence shows | IN PROGRESS | fix(T1805) | the data build and the Mac test |

Release: this release
Affects: data

## Owner
- [x] 2026-12-24 — findings page, "yes" (move it): q-closures-mcdonell ("Yes, down to the bridge"), trinity ("Yes, move both ends"), martel,
  iceberg, lodgepole, sookefalls, donald, toquartfalls, somass-signs ("Yes, move it to 0.5 km"), girlguide, oxbows ("Yes, both").
- [x] 2026-12-24 — his notes, sookefalls: "This will then take the same split as other I think"; trinity: "Yeah also make sure our map has the
  proper bridge here. We won't fix it but"; oxbows: "Make sure we got all oxbow too".
- [x] 2026-12-24 — findings page, "no" (keep): q-closures-muchalat, nass and dutch. Nass: "Could you look into this more tidal only counts where
  the realt tidal boundary is defined by dfo. The 44km is not it. When do doesn't define an end we use the dfo general definition of furthest
  land points for mouth." Dutch: "No we are just using the fwa. It is mostly just a reference that a user with validate against in person."
- [x] 2026-12-31 — decision card, "Remove both splits": the Dutch Creek line is removed after all (T1710). It reverses the "no" above.

## Built
Each cut's `_note` holds the book's words, the sources for and against, how it was measured, why this point, the alternatives and how sure.

Pages are the PDF's, 2 more than the printed ones.

| Water | Line, metres up the river | What changes for an angler | Sure |
|---|---|---|---|
| Zymoetz below McDonell Lake (p.60) | 110,096 to 109,028, the bridge | 1,068 m more is closed, with four small creeks | medium |
| Shuswap, Trinity Bridge (p.77) | both ends 49 m up, from the new bridge | the closed 100 m moves; DFO's rows too | medium |
| Thompson below Martel (p.34) | 46,320 to 45,942 | bait ban on 378 m more | medium |
| Chambers Creek (Region 6) | 2,598 to 8,165, the head of Iceberg Bay | 5.6 km of sea no longer shows a creek's rules | high |
| Lodgepole Creek (p.40) | 23,081 to 7,120, the falls at km 26 | 16 km takes the upper row: 1 trout or char, was release | high |
| Sooke River Falls (p.20) | 8,648 to 7,385 | fly fishing only ends at the lower falls | high |
| Columbia at Donald (p.37) | gauge, 1,740,165, to 1,741,687 | no towing, 15 kW and the wetlands note end 1.5 km sooner | high |
| Toquart falls (p.21) | 7,306 to 7,463 | 157 m opens Nov 1-May 31 | medium |
| Somass, upper signs (p.20) | 6,827 to 6,212, 500 m above the tidal board | 615 m opens Aug 25-Nov 15, for salmon too | medium |
| Stamp, Girl Guide Falls (p.20) | 4,018 to 4,131 | 113 m takes the lower river's bait dates | medium |
| Okanagan oxbows, two hillside ends (p.76) | 1,542 to 1,378; 685 to 252 | 597 m of hillside streams close Apr 1-June 30 | medium |

- The two oxbow lines' names end at the new cuts too (`name_variants.json`), else the hill streams would have kept the row.
- The Sooke's fly fishing row ends at the cut the closed 100 m already uses; `sooke_river__sooke_river_falls` is gone, so no two cuts share a place.
- Kept, with the evidence in the cut: the Gold at the Muchalat, the Nass tidal line. Dutch Creek at Columbia Lake was kept too, until T1710.
- His Trinity note: our map draws the old bridge, because OpenStreetMap does; the bridge is not drawn by us. His oxbow note is checked in the
  findings work, and no oxbow is added here.
- RULINGS E72 to E74.

## Not covered
Nobody has seen the signs on the ground. The Kootenay Canal ("river") is a row for T1659, PR 1207. Lines that wait for his next answer stay.

## Done when
- `test_t1805_moved_lines.py` and `test_t1806_second_answers.py` pass.
- The data build's binding diff shows only the changes in `tickets/T1800-files/mac-checks.md`.
