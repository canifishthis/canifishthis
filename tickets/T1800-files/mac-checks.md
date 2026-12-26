# T1800 and T1801: what the data build must show

Part of the one 1.1.0 data build (list: `tickets/T1600-files/cloud-mac-checks.md`). The binding diff and the answers diff show these lines and
no other water.

- T1800, the closures answered on the findings page (the same branch and the same new atlas). The registry holds `wsc:100-046202-028692` (Thompson Creek), `wbk:329520687`,
   `wbk:329522178`, `zymoetz__transmission_line_crossing_6_km`, `zymoetz__top_of_lower_gorge` and `thompson_creek__northrop_spawning_channel`;
   line 355993381 runs to about 1,884 m. Binding diff, only these: the Zymoetz and its creeks gain `zymoetz_river.r3` from 6.1 to 18.3 km and
   `.r2` from 6.1 to 8.4 km; Thompson Creek above 84 m and its branch 356315359 gain `stave_river.r2`; the two lakes gain the Bluey row; Seton Lake and
   Morice Lake gain one note each, no creek does; Skookumchuck Creek
   gains `skookumchuck_creek.r1` from 28,427 to 29,579 m, the mainstem only; the Halfway River
   `halfway_river.r1` from 12,421 to 13,338 m; the Illecillewaet River `illecillewaet_river.r1` from 38,481 to 39,674 m; the Campbell River
   `campbell_river.r2` is on 36,026 to 35,926 m, the dam's cut IS the end of Upper Campbell Lake (no piece above it), and 35,881 to 36,026 m
   gains the two rules that start at the dam; the Puntledge `puntledge_river.r2` goes down to 6,801 m (was 7,009 m).
   The Wigwam's line is at 22,684 m: the river to 26,352 m, its creeks there and Bighorn Creek (`gnis:12449`) with its side creeks gain
   `wigwam_river_upstream_km42.r1` to `.r3`; the river there leaves `wigwam_river_downstream_km42.*`, and the creeks that join it between
   22,684 and 26,352 m leave `elk_river_s_tributaries.r1` to `.r4`; the classified-water pins of the two rows move by
   the same metres (read the diff, then write them). The Somass is tidal up to 5,712 m (was 5,521 m): `somass_river.r1` and DFO's three
   places start there, and the pool below reads tidal. Gauge 08HB017 is about 120 m from the new end: see on which side it falls.
   The later answers, only these: `atnarko_bella_coola_rivers.r9b` on the South Atnarko, and its creeks go from `.r9` to `.r9b`; `wbk:329459458` gains the Vaseux row; the
   Rancheria row gains the Little Rancheria, Big (about 685 km with its creeks), Tootsee, Freer, Alan and Carlick creeks; the Flathead's
   tributaries row gains the 451 sections of T1279 (Sage, Kishinena, Starvation, Elder, Calder) and a few more (North Kintla, 14 km before short lines are dropped); the
   Similkameen gains up to nine creeks (47 km before that, maybe two after), and no other river gains any (list `border_mouths`: each line must end at the 49th parallel); Hays Creek is
   tidal up to 135 m; the Nass: T1806 below; the Ash cut is at 5,384 m; the Kitimat hatchery cut at 6,265 m, for our row and DFO's;
   the Sooke is closed at 7,285-7,385 m only, with creek 354135835; the Serpentine cut is at 24,270 m, the Kokish one at 2,980 m, the Mission one at 21,184 m, the Woodbury one at 1,331 m;
   the 22 creeks that join the Serpentine between 17,098 and 24,270 m (Latimer Creek, 356313767, and 21 without a name; their side creeks too) go from
   `serpentine_river.r1` to `.r2` and `.r3`; the main stems only on the Kokish (2,078-2,980 m opens), Mission (21,184-23,483 m opens) and Woodbury (1,331-1,774 m opens);
   Prudhomme Lake's four rules are notes; the Anzac creek 359459130 is closed Aug 15-Mar 31; Tenas Lake releases steelhead and asks for the stamp.
   Run `test_northrop_side_channel.py`: the Stave feeds the Ruskin channel's head and is never its tributary.
   `app/conformance/src/regs/waterGroup.fixture.test.ts` ("seven parts", the old Zymoetz label) follows its rebuilt fixture.
- T1801 (same branch): the bundle prints "3 closed lake parts drawn" and the salmon file holds `lp` with all three. On the Game fish map Morice
   Lake's outlet is red on any day; Seton Lake's arm above the dam is red on Apr 1 and May 31, not on Mar 31 or Jun 1; Prudhomme Lake south of the
   bridge on Aug 1 and Oct 31, not on Jul 31. None shows on the
   Salmon map. Look on web, iPhone and Android, light and dark. A tap on the red opens the lake.
   Each of the three is red on its own Map too, and its page says "The red part of the map is closed at those times. This page shows the rest of the lake." on a closed day;
   on an open day only "This page shows the rest of the lake."
- T1802: the registry holds `area:hazard_area:rubble_creek_landslide_hazard_area`; the binding diff shows nothing for it. The tiles hold the layer
   `hazard_area`. `section_note` gains the slide warning on every section of the Cheakamus River, Daisy, Shadow, Lucille and Deadmans lakes and the creeks
   there. Look on web, iPhone and Android: the shape with its name on the map, the warning at the top of the Cheakamus River and Daisy Lake pages,
   the river with "Only part of this water is in the area." The name stands once on the map at z11 to z13. The website's page of Daisy Lake says it too.
   The shape has amber stripes and a solid edge. Bleeker Lake's page opens with "⚠ WARNING! Dangerous thin ice due to aeration! (B.C. Synopsis p.29)",
   Pinchi Lake's with "⚠ NOTE: see mercury warning on page 75 (B.C. Synopsis p.60)"; the mercury advice opens the pages of Jack of Clubs and Williston lakes too; 23 waters have such a note. The creeks into them do not.
- `answers_diff` does not compare `lp`: read the three shapes and their days in the salmon file.
- The guide's cases: `lake_bound_by_a_steelhead_rows_other_line` names Morice Lake, because of `morice_river.r8`.
- T1803: the registry holds `columbia_river__mud_lake` at 1,926,922 m. Binding diff, only these: `columbia_river.r11` starts there (was the Fairmont cut,
   1,933,351 m) and ends at Columbia Lake as before; `columbia_river.r12` is on Columbia Lake to Donald only (T1805 below); the three side channels 355994562,
   355992187 and 355991777 gain `fraser_river_upstream_of_mission.r1` and `.r6`. No fish answer changes but bait for sturgeon in those channels. The two "Jeperson" channels read "Jesperson's". Twelve lakes
   lose the star in their name; eight cuts have new words, and no saved cut moves. The search for "Ten Mile Pool" still finds the Chuckwalla.
- T1803, Chapman Creek: `chapman_creek.r2` and DFO's place `2:chapman-creek:upstream-of-tidal-water-fishing-bo` meet at 3,962 m (was 3,905 m), and
   the closure ends at 4,062 m (was 4,004 m), each within 20 m. No other water changes.
- T1805, eleven lines. The registry loses `sooke_river__sooke_river_falls`. The cuts sit, each within 20 m, at: Zymoetz bridge 109,028; Shuswap 63,678 and
   63,778; Thompson 45,942; Chambers Creek 8,165; Lodgepole 7,120; Sooke 7,385 (unmoved); Donald 1,741,687; Toquart 7,463; Somass 6,212; Stamp 4,131;
   oxbow 356559193 at 1,378 and 356502967 at 252. Binding diff, only these: `zymoetz_river.r1` gains 109,028 to 110,096 m and the creeks 360784795,
   360861943, 360788309, 360241575; `shuswap_river.r2` and DFO's row move 49 m up; `thompson_river_downstream_of_kamloops_lake.r5` gains 45,942 to
   46,320 m; Chambers Creek is tidal up to 8,165 m; the Lodgepole from 7,120 to 23,081 m, with the 47 creeks that join it there (North Lodgepole, Pioneer, Sportsman,
   Rockcleft, Campsite, Pylon, Pineclad, Turret, Abode and 38 without a name) and their side creeks, goes from the lower row's three rules to the upper
   row's, for whichever of the two rows walks creeks, and its Class II pins and notice places move by the same metres; `sooke_river.r1` leaves 7,385 to 8,648 m, Mary Vine
   Creek and 354144711; `columbia_river.r12`, `.r13`, `.r14` leave 1,740,165 to 1,741,687 m, no creek changes; `toquart_river.r2` leaves 7,306 to 7,463 m;
   `somass_river.r1` and DFO's four places end at 6,212 m; on the Stamp 4,018 to 4,131 m goes from `.r3` to `.r4` and `.r4x`, DFO's bait place too; the two oxbow
   lines lose the exemption above the new ends. No creek joins the moved metres of the Toquart, Somass or Stamp. Two side channels
   may be cut too, where a cut now stands between their two ends: the Columbia's 356369273 (1,741,614 to 1,742,253 m) and the Thompson's 355995299 (44,822 to
   46,179 m); 355995303 joins the Thompson at 45,989 m. No other water changes. The next fixture has the label "bridge below McDonell Lake": then
   `waterGroup.fixture.test.ts` and `WaterMapView.test.tsx` follow it. A search for "Sooke River Falls" still finds the river.
- T1806. The registry gains `nass_river__signs_below_the_meziadin_river` at 188,725 m, `wbk:329461445` "Nemes Oxbow" and `wbk:329461320` "Lougheed Oxbow", both of
   kind stream, and loses `skeena_river__above_babine_river`; the Skeena 2 cut is at 125,460 m on the river itself (line 360887278, not the side channel 360220099, whose mouth is at 125,471), the Little Campbell signs at 1,647 m, each within 20 m. Binding diff,
   only these: `nass_river.r2` gains 188,725 to 189,239 m and the creek 360856734, never a creek above Meziadin Lake (Hanna, Tintina, Strohn), and DFO's two
   active Nass places meet at the signs (its dormant one names the confluence and stays there; the side channel 360233024 straddles the signs); DFO's three Skeena sockeye places end at 335,400 m, not at the gauge (337,741); the Skeena 2 licence, its stamp waiver and DFO's Kitsumkalum
   place go up from 123,961 to 125,460 m, the river only, with the side channels there (360235002, 360237772, 360238936, 360238609, 360241422; E17 cuts the ones that straddle an end);
   `campbell_river.r3` and DFO's place gain 957 to 1,647 m with the creek 356136026; the two Oliver loops leave `okanagan_river_oxbows.r1` and gain `okanagan_river.r1`, `.r2`, `.r3`, `.r5`, `.r6`, `.r7`,
   and read closed Apr 1-June 30, July 30-Sept 15 and Oct 1-Nov 15. `okanagan_river_oxbows.r2` (July 30-Sept 15, the December book) moves with `.r1` in every line below. If a loop is not a stream, stop: it would read open. T1805's two oxbow names end at 1,378 and 252 m. `test_one_water_kind.py` counts 44 polygons (38 and the nine below, less the three of round four).
- T1806, fourth round. Lost from the oxbows' one water: `wbk:329459219`, `wbk:329459234`, the lines 356548176, 356522958 and 356455105. `wbk:329460316` is absorbed by Park Rill (`fold_confirmed_sloughs`),
   which then reads closed Apr 1-June 30 to its mouth.
- T1807. The build prints no error of `FWA correction weaver-creek`. Weaver Creek runs under bridge No. 3 (-121.8746, 49.32813); the Sakwi cut stands at 2,212.5 m on 356303490, within 5 m; Weaver above it is closed all year with
   356328559 and its side creeks; Sakwi Creek with its new last 446 m and its side creek 356150807 reads OPEN under Region 2's rules (T28: a creek named only as the end of a rule is left out); Weaver below keeps its season. The gauges 08MG009 and 08MG010 stay on Weaver Creek. No loop, and no line at -121.8763, 49.3300.
- T1806, third round. New cuts: `wahpeeto_creek__falls_at_the_foot_of_the_gorge` (3,575 m), `wahpeeto_creek__100_m_below_falls_at_the_foot_of_the_gorge` (3,475 m),
   `okanagan_river_oxbows__461418_upper_end_of_the_ditch` (2,359 m), `okanagan_river_oxbows__558447_foot_of_west_slope` (2,431 m); moved: Kasiks 17,200, Quinsam 3,035,
   Yakoun 45,765, Nass tidal 4,732 m, each within 20 m. Binding diff, only these: DFO's two Kasiks places meet at 17,200 m, with the creek 360872425 and the side channel 360232397, which straddles the line;
   the Quinsam's closure gains 3,035 to 3,308 m; `yakoun_river.r1` gains 45,765 to 46,045 m with the creeks 360472150, 360616375 and 360460135;
   `wahpeeto_creek.r1` gains 3,475 to 3,575 m; the Nass is tidal up to 4,732 m, so the rules leave 1,805 to 4,732 m, and the 21 small creeks that join there now meet
   tidal water (E21: fresh to their own mouth; no creek above 4,732 m changes); `okanagan_river_oxbows.r1` leaves 517 to 2,359 m of line 356528832 and 2,431 m to the top of
   356557229, and both read closed Apr 1-June 30. The added lakes read "6 more" (`wbk:-30` to `wbk:-35`) and `one_water_report.json` has them and 329461526, 329461334,
   329461401 under `took_still_water`, 17 in all. If one is kept apart, stop. Look at the nine loops on the map in stream colours, on web, iPhone and Android: six are not in the atlas.
- T1806, fifth round. The Nitinat's tidal cut stands at 24,606 m on 354155007, within 5 m: the river from the lake (23,306 m) to there leaves the river's rules and reads as tidal
   water. Two new cuts at the river's edge: the creek 354152925 near 35 m and the side channel 354087840 near 115 m, tidal below them, river water above.
   The San Juan side channel 354087703 has no cut at 681 m and no tidal piece, and its loop 354087702 (447 m) is river water with it: both read closed July 15-Aug 31, 1.1 km that
   was tidal. If a piece still reads tidal, stop. The Campbell's cement block does not move.
- T1806, seventh round. `atnarko_river__signs_near_tweedsmuir_park_lodge_stuie` stands at 2,865 m, within 20 m: DFO's coho place below it gains 2,339 to 2,865 m with the creek
   360471530 (joins at 2,350 m), and the place above it loses them. Nothing else moves.
- T1808. The atlas build prints `sea shapes: N section(s)`, N 7 or 8 (8 when the 26 m outlet line 354140138 in Nanaimo is in the graph): five shapes, and the ways out of Wyclees and Elizabeth Lagoon. `tidal_sections.json` has the owners `sea:329532776`, `sea:329467950`, `sea:329064448`, `sea:329462887` and `sea:329454637`.
   On the map, web, iPhone and Android: no lake at David Lam Park in False Creek (49.27142, -123.12412) and in Nanaimo's Maffeo Sutton Park (49.17106, -123.93758); the "Tidal water" colour stands there and a tap
   opens nothing. Lost Lagoon (49.2956, -123.1411) still opens as a lake. The count of the tiles' `lake` layer drops by eight (five sea shapes, three below). Wyclees Lagoon (51.2559, -127.3576) was drawn as a part of Docee River and is "Tidal water" now, like Elizabeth Lagoon (51.6742, -127.7401); Docee River's page keeps the
   344 m between Long Lake and the lagoon, with DFO's salmon closure, and names it "Wyclees Lagoon → Long Lake outlet" (new cut `docee_river__wyclees_lagoon`), never "a river polygon". The tidal area's edge by Ewen Slough (329291987) may lose a 25 m strip on the shore; nothing else moves.
   The build also prints `not water: 3 polygon(s) of the Freshwater Atlas left out`. No lake at Kitsilano Pool (49.27355, -123.15825), the houses in Tsawwassen (49.00916, -123.03916) and
   the port yard near Prince Rupert (54.23714, -130.32086); a tap there opens no lake. The "Tidal water" colour can stand there as before (all of the Tsawwassen one): it is DFO's own shape.
   A real pond 50 m from the port yard (329680683) stays an "Unnamed lake".
