# mac-data-build: the ONE data build, for the bigger 1.1.0 (cloud, updated 2026-12-26 08:10Z; section C of mac-ready.md)
Dawson picked "Yes, fixes you already ruled on" (2026-12-22). Not in this build: the two features (depth charts, stocked lakes; they come after it) and findings he has not answered.
Build once, and ONLY when #1181 (with T1722) and the city closures he accepts (T1723, #1233) are all ready: Dawson wants them in 1.1.0 ("we want them in this release"). READY since 12-25: the joined branch and its commit are in step 1 of the steps page. It starts only when Dawson says so in the Mac chat. Late ones wait: T1656, T1665, and anything under 2 without a PR when the build starts. "Lines" = tickets/T1600-files/cloud-mac-checks.md on the PR's branch.

## 1. PRs that wait for this build (never arm them one by one: they land together, by the steps page)
- #1135 December book, #1141 three late rulings (both T1179). #1260 (T1647) every Indian reserve from the federal map (new atlas and tiles): its stop and looks are in steps 5 and 7 of the steps page.
- #1224 (T1653, T1660 to T1664, and since 12-23 T1800 to T1803; new atlas). For all of them, read tickets/T1800-files/mac-checks.md on the joined branch: it wins over the lines here. A reach run on the old atlas stops: wbk:328991062
  is only in the new one. Check that the new registry also holds seeley_creek__seeley_lake and south_atnarko_river__tenas_lake.
  Binding diff: 360878501:0 (630 m of the South Atnarko) gains atnarko_bella_coola_rivers.r2 and nothing else gains it; Seeley Creek
  above the lake loses its row; Weaver Lake and Kootenay Lake (Main Body) gain one note each; four lakes swap the Morgan and Little
  Mitten rows; wbk:329220512 is no longer a named water. T1800 to T1803 move more, by that page.
- #1247 (T1645 step 2; full atlas) salmon closed on the Yukon drainage and Silver Salmon River. Both new cuts are placed; the reach run places both notice places, none of their
  waters outside Region 6. Salmon diff: only chinook in the Yukon drainage, and salmon on Silver Salmon River and Kuthai Lake, change, to closed. Nothing opens.
  Shipping order on staging (in PRODUCTION: fill the `live` day only once a feeds worker that holds 5cfe4ceed is live there; 1.1.0's worker does): the feeds worker, then the data release, then the release's day in `live` at the top of data/curated/dfo_salmon/notices.json (once for each of the two places) and a sync. Its new words and 150 days are proposals.
- #1207 (T1659, a draft; atlas) ponds that close with their river. river_call_report.json says 144 ponds, none held but perhaps South Nanaimo (328966554) and Nordic (328965778): if one is held, tell the cloud. The binding diff lists those 144 and no other, and "Ewen" turns tidal.
  BEFORE THE BUILD IS USED show Dawson the diff's lines for the Kootenay Canal (49.4553, -117.4890; one of the 144), he was promised that; list there too whether the rules of Rover Creek and Bird Creek change. The pool below Terzaghi Dam (50.7875, -122.2191) says closed all year; Carpenter Lake above it is unchanged.
- T1686 seventeen bugs in the atlas, tiles, gauges and trout data (#1275, branch fix/T1848-next-data-build-two; it holds this and T1848). Read the binding diff and
  look at the lakes whose way out changed; Adams and Waneta were the hard ones. The build must show: a line "exits: N left out" with the
  Theodosia, the Kloiya and Lava Fork (a person reads any other name on it); about 4,376 cascades on the obstacles map (3,911 before)
  and a printed list of names left out; Honeymoon Lake with no "See down to"; Sherwood Pond with a Size. Lakes counted under
  "secchi > the lake's max" go into T1648: in some the depth is the wrong figure.
- T1848 (#1275 too; new atlas and tiles): closed creeks no longer red across Lake Revelstoke and Big Horn Reservoir; whole-lake boxes (Kidney, Oyama); an Ash River side channel.
  The build prints "(T1848) N line(s) drawn through M lake(s) carried another key": about 121 for Revelstoke Lake, 9 for Big Horn Reservoir, few others. Many other lakes, or a
  big river's name: stop, tell the cloud. The rest of what to look at: tickets/T1848-next-data-build-two.md on that branch. Tested on made-up data only.
- T1688 the regions are in the tiles twice (joined): one tile build.
- #1256 (holds T1675, T1657, T1751). T1675 stored answers, with T1657 set lines on Nilkitkwa Lake: compare the answers with the live release; only the waters named in its ticket change.
- #1255 (holds T1676, T1752; atlas). T1676 rule reader: compare licensing_section and licensing_carried; only Limonite Creek (to B) and the Sitkatapa change (T1752 alone moves neither).
- #1256, T1751 no crayfish on fly fishing only water: the answers diff shows that and nothing else. Vedder River: May 15 crayfish closed, June 15 "25 a day".
- #1255, T1752 side creeks that only mark a closure's end are left out; the Classified Waters licence climbs above a head lake. Only the creeks in its ticket's table
  move; Kirkup Creek (Jordan) stays closed all year. The licence reaches about 7,000 km more streams: much more, list the rivers for Dawson. POLICY_VERSION 61, over #1141's 60.
- #1181 (T1720 drinking water areas, and since 12-23 T1722 the National Wildlife Areas: NEW ATLAS AND TILES). Check that `ci ok` is green and that the
  PR waits for no answer from Dawson. The area-edge gate (G6) may stop on wildlife_areas_closed or wildlife_areas_open, and calendar.moments on two night windows on
  one creek (Widgeon beside the Pitt River): write what it lists into the PR; the G6 stretches are Dawson's calls. T1722's binding diff: only waters inside the eleven outlines
  move; Wilmer, Brisco and Bonell creeks and the last stretches of Bugaboo and Nanoose creeks read closed inside only. T1720's: its Lines.
- #1233 (T1723; atlas FIRST: new names, outlines and one cut join only there) city closures; holds #1181, so merge it after. Head 8fb627722 (green, main merged in), or newer.
  Binding diff, all closed all year: Godwin Lake, Surrey Lake (Surrey), Salish Pond, Diefenbaker Park Pond, Sunstone Park Pond, Rainbow Lake
  (Whistler), Allen, Hamilton, Stevens and Henderson Lakes, No. 2 Reservoir, Swan Lake (Saanich), Stocking Lake (its boat rule stays), 21 Mile Creek
  above its new cut 2.7 km from the mouth, and the waters inside Browne Creek Wetlands, Peach Creek Spawning Channels, Great Blue Heron
  Nature Reserve and Lexw Qwò:m Park. Must NOT move: Surrey Lake in Region 3, Mahood Creek, the Vedder River with its side channel and Canal.
  Lake Maxwell has no new rule: look that it is grey on the Rules map and its own map, says "No public access" and keeps its motor rule.
  Eight entries for docks and swimming beaches on seven lakes add a standing rule and move no state or map colour (Stuart Lake stays "Region rules only").
- #1264 (T1832; new atlas; head af976db15) Frog, Katherine, Redfern and Squirrel Lakes. Binding diff, only: wbk:329021836 and wbk:329021863 each gain frog_lake.r1 to r4; katherine_lake.r1 to r3 leave
  wbk:329098146 for wbk:329184498; wbk:329355288 gains redfern_lake.r1 to r3; wbk:329126717 and wbk:329126778 gain squirrel_lake.r1 to r3; unresolved rules drop by 10 (18 to 8). The answers diff shows those lakes only. In the `--with-data` tests watch test_curation_review_queue.py
  (it uses the Frog row and could not run in the cloud).
- #1268 (new atlas; ac41f1e62 or newer) T1753 the Hamber Park tag; T1754 Waneta Reservoir up to Seven Mile Dam, and Seven Mile Reservoir up to the Salmo River, are lakes; T1755 31 river
  places named in full words. What must change, and nothing else: "Mac check" in the three tickets on its branch.
- T1759 and T1870 (branch fix/T1759-river-parts-in-order; its PR opens when GitHub is less busy). Look at: Beaverfoot River, the first part holds the mouth, "Flows into Kicking Horse River"
  beside it; Nimpkish "Davie River confluence → Source, except Nimpkish River Eco Reserve"; Tabor Lake one line about set lines, not two; Pitt River (lower) no bait for sturgeon,
  Harrison River still one; Vedder to Chilliwack still steps on the map. The build stops if a cut would break the step from one river into the next.
- T1871 (branch fix/T1871-inches, joined): Adams River "80 cm (31.5 in) or longer". Needs the trout step on the steps page. T1874 (five stored answers) and T1876 (creeks count like their classified river) are joined too, and so are T1881 (seven small rule and word fixes), T1857, T1858, T1869, T1901 and T1913: what to look at is on `git show origin/notes:mac-build-looks.md`.

## 2. Planned, not ready (Dawson may take any out)
- T1648 (joined; facts only): 98 lakes get their right depth or none. 
- New atlas: T1656 the Creston area's bass and perch rule stops at its edge.
- T1665 closures of upper creeks go on above the lake: a reach run and a count FIRST. If Dawson has not settled that list, build without it.

## 3. Fixes that merge without the build, and show after it: on their own page, look at each on the new build: `git show origin/notes:mac-after-build.md`.

## Steps: on their own page, `git show origin/notes:mac-build-steps.md`. Build first, then merge: one branch data/1-1-0, one build, one pull request.
T1656 only after Dawson has seen before and after pictures of Goat River and Corn Creek; in the diff only waters that touch the Creston area move.
