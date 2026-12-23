# mac-data-build: the ONE data build, for the bigger 1.1.0 (cloud, updated 2026-12-23 08:55Z; section C of mac-ready.md)
Dawson picked "Yes, fixes you already ruled on" (2026-12-22). Not in it: stocked lakes (T200) and findings he has not answered.
Build once, and ONLY when #1181 (with T1722) and the city closures he accepts (T1723, #1233) are all ready: Dawson wants them in 1.1.0 ("we want them in this release"). NOT READY on 2026-12-23. Sun Dec 27 is the earliest day, not a fixed one. Late ones wait for the next release: T1656, T1665, T1688's tile rebuild, and anything under 2 without a PR when the build starts. "Lines" = tickets/T1600-files/cloud-mac-checks.md on the PR's branch.

## Today
Nothing. T1660's cause was read on the Mac (#1220); the fix is in #1224, which holds #1220's commit.

## 1. PRs that wait for this build (never arm them one by one: they land together, by the steps page)
- #1135 December book, #1141 three late rulings (both T1179).
- #1224 (T1653, T1660 to T1664, and since 12-23 T1800 to T1803; new atlas). For all of them, read tickets/T1800-files/mac-checks.md on its branch: it wins over the lines here (not there
  yet on 12-23 08:30Z? wait for the push). A reach run on the old atlas stops: wbk:328991062
  is only in the new one. Check that the new registry also holds seeley_creek__seeley_lake and south_atnarko_river__tenas_lake.
  Binding diff: 360878501:0 (630 m of the South Atnarko) gains atnarko_bella_coola_rivers.r2 and nothing else gains it; Seeley Creek
  above the lake loses its row; Weaver Lake and Kootenay Lake (Main Body) gain one note each; four lakes swap the Morgan and Little
  Mitten rows; wbk:329220512 is no longer a named water. T1800 to T1803 move more, by that page.
- #1247 (T1645 step 2; full atlas) salmon closed on the Yukon drainage and Silver Salmon River. Both new cuts are placed; the reach run places both notice places, none of their
  waters outside Region 6. Salmon diff: only chinook in the Yukon drainage, and salmon on Silver Salmon River and Kuthai Lake, change, to closed. Nothing opens.
  Shipping order, also in production: the feeds worker, then the data release, then the release's day in `live` at the top of data/curated/dfo_salmon/notices.json (once for each of the two places) and a sync. Its new words and 150 days are proposals.
- #1207 (T1659, a draft; atlas) ponds that close with their river. river_call_report.json says 43 ponds, 0 held, 0 outside; the binding diff
  lists those 43 and no other. If the build stops and names a pond, tell the cloud. The pool below Terzaghi Dam (50.7875, -122.2191) says closed all year; Carpenter Lake above it is unchanged.
- T1686 seventeen bugs in the atlas, tiles, gauges and trout data (branch fix/T1686-next-data-build, no PR yet). Read the binding diff and
  look at the lakes whose way out changed; Adams and Waneta were the hard ones. The build must show: a line "exits: N left out" with the
  Theodosia, the Kloiya and Lava Fork (a person reads any other name on it); about 4,376 cascades on the obstacles map (3,911 before)
  and a printed list of names left out; Honeymoon Lake with no "See down to"; Sherwood Pond with a Size. Lakes counted under
  "secchi > the lake's max" go into T1648: in some the depth is the wrong figure.
- T1688 the regions are in the tiles twice (branch fix/T1688-regions-once): one tile build. Only after Dawson's yes on the findings page.
- #1256 (holds T1675, T1657, T1751). T1675 stored answers, with T1657 set lines on Nilkitkwa Lake: compare the answers with the live release; only the waters named in its ticket change.
- #1255 (holds T1676, T1752; atlas). T1676 rule reader: compare licensing_section and licensing_carried; only Limonite Creek (to B) and the Sitkatapa change (T1752 alone moves neither).
- #1256, T1751 no crayfish on fly fishing only water: the answers diff shows that and nothing else. Vedder River: May 15 crayfish closed, June 15 "25 a day".
- #1255, T1752 side creeks that only mark a closure's end are left out; the Classified Waters licence climbs above a head lake. Only the creeks in its ticket's table
  move; Kirkup Creek (Jordan) stays closed all year. The licence reaches about 7,000 km more streams: much more, list the rivers for Dawson. POLICY_VERSION 61, over #1141's 60.
- #1181 (T1720 drinking water areas, and since 12-23 T1722 the National Wildlife Areas: NEW ATLAS AND TILES). Check that `ci ok` is green and that the
  PR waits for no answer from Dawson. The area-edge gate (G6) may stop on wildlife_areas_closed or wildlife_areas_open, and calendar.moments on two night windows on
  one creek (Widgeon beside the Pitt River): write what it lists into the PR; the G6 stretches are Dawson's calls. T1722's binding diff: only waters inside the eleven outlines
  move; Wilmer, Brisco and Bonell creeks and the last stretches of Bugaboo and Nanoose creeks read closed inside only. T1720's: its Lines.
- #1233 (T1723; atlas FIRST: new names, outlines and one cut join only there) city closures; holds #1181, so merge it after. Seen at 85d60c77e.
  Binding diff, all closed all year: Godwin Lake, Surrey Lake (Surrey), Salish Pond, Diefenbaker Park Pond, Sunstone Park Pond, Rainbow Lake
  (Whistler), Allen, Hamilton, Stevens and Henderson Lakes, No. 2 Reservoir, Swan Lake (Saanich), Stocking Lake (its boat rule stays), 21 Mile Creek
  above its new cut 2.7 km from the mouth, and the waters inside Browne Creek Wetlands, Peach Creek Spawning Channels, Great Blue Heron
  Nature Reserve and Lexw Qwò:m Park. Must NOT move: Surrey Lake in Region 3, Mahood Creek, the Vedder River with its side channel and Canal.
  Lake Maxwell has no new rule: look that it is grey on the Rules map and its own map, says "No public access" and keeps its motor rule.
  Eight entries for docks and swimming beaches on seven lakes add a standing rule and move no state or map colour (Stuart Lake stays "Region rules only").

## 2. Planned in #1155 and #1159, no code yet (Dawson may take any out)
- New atlas: T1656 the Creston area's bass and perch rule stops at its edge.
- T1665 closures of upper creeks go on above the lake: a reach run and a count FIRST. If Dawson has not settled that list, build without it.

## 3. Fixes that merge without the build, and show after it (look at each on the new build). #1175, #1177 and #1178 wait for Dawson's answers before they merge.
- #1175 Edmond and Wilkie Creeks: no "Open" sentence. Grady Creek: no "all year". Iron River: still "Open Jul 15–Aug 31".
- #1176 Stellako River between the two signs, Gear in summer: all four baits under "Not allowed".
- #1177 (atlas and a new bundle: cut_place has a new column) the release step passes; it may stop on a searched place far from every part, and names it; searching "Cedarvale" opens the stretch at Cedarvale.
- #1178 Littlejohn Creek, Licence, under 16, other province: permit, "Nothing else …", then the basic licence with its price. Compare the exemption lines before and after.
- #1179 (atlas) Kitsumkalum River, Facts: about 110 km, its fish, drainage area, August temperature. Read in report.json the rivers whose main line changed, "main stem shorter than the item's longest section".
- #1182 the first promote may refuse a cut it used to call made: read each one before any `--accept-unplaced`. "NOT COMPARED" for three lists, once, is expected. With it (T1717) brook trout on gnis:24390, Lower Arrow Lake's tributaries, lose "1 over 50 cm", as the book says. The wider card check
  stopping on any other water is a real finding: keep the message.
- #1187 Adsett Creek, July 15: the bull trout row says its possession limit of 1.

## Steps
On their own page: `git show origin/notes:mac-build-steps.md`. Build first, then merge: one branch data/1-1-0, one build, one pull request.
T1656 only after Dawson has seen before and after pictures of Goat River and Corn Creek; in the diff only waters that touch the Creston area move.
