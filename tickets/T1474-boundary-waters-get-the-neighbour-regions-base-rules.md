# T1474 — Waters that touch a region line get the neighbour region's base rules

Status: OPEN — 0.12.0 data rebuild after rc.3 (owner 2026-12-13; first filed for 0.12.1, owner 2026-12-09: "Ship and ticket this for 0.12.1 we should do an entire boundary waters test
driven development changes")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1474 | Waters that touch a region line get the neighbour region's base rules | OPEN | — | all (Claude): boundary-water tests first, then the fix |

Source: the 0.12.0 binding diff (2026-12-09, candidate r-5fdc1a49235d vs live r-cb33c6f1a341; maps in `T1474-files/`).
Lines that lie inside ONE region now ALSO bind a neighbour region's base rules, where the live release did not:
- Cheslatta River (FWA 356358538, 38.9 km, wholly in MU 6-4): + Region 7A's 21 base rules (map 1)
- Rainbow River (359572713, 54.3 km) and two Liard-watershed lines (359003332, 359021264), Region 7: + Region 7A's 21 (map 2)
- Liard River (359006373, 359017764) and Contact Creek (359554864), Region 7B: + Region 6's 28; two pieces lie well
  inside 7B (map 3)
- an unnamed 10.5 km tributary (356288048, FWA 100-139764), Region 2 home: + Region 3's 21 (map 5)
Most touch the region line at one end only: "touches the line" seems to count as "lies in both regions". Right as built:
the West Road (Blackwater) River pieces and Wolverine River on the 5/7A boundary river (map 4). The atlas was rebuilt
for 0.12.0 on main's inputs since 2026-12-04; batch 6's code does not touch region membership.

## Owner (2026-12-09)
- [x] 2026-12-09 — The maps: fix before 0.12.0, or ship and ticket? → "Ship and ticket this for 0.12.1 we should do an entire boundary waters test driven development changes" (2026-12-09)
- [x] 2026-12-13 — Build in rc.3, or wait for 0.12.2? → "find data issue and fix the other items that dont need new data then rc3 will have non data change tickets and then after rc3 in 0.12.0 we will rebuild data fixes in before release to prod" (2026-12-13). So: find the cause and fix it test-first now; rc.3 ships no new data; the data rebuild with this fix comes after rc.3, inside 0.12.0, before prod.

## Work
Test-driven, over ALL boundary waters: write the cases first (a line wholly inside one region and touching the line at an
end gets one region; a boundary river gets both; a line crossing the line gets each region on its own side; the
Cheslatta, Rainbow, Liard, Contact Creek, West Road and the R2 tributary as named cases), see them fail on today's atlas,
then find the change since 2026-12-04 and fix it. A province-wide count of lines binding two regions' base rules, before
and after, for the owner. Size: M.
