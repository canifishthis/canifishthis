# Regs audit, Region 4 (Kootenay): what the app shows vs the synopsis

Owner, 2026-12-17: "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the
regs-<R> file) against the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF
directly: never start from the parsed rows and look for confirmation. Per water: limits, sizes, dates/closures,
gear/bait, species, and where the rule starts and ends. Unsure counts as ✗, never \"?\". Change nothing under data/."

Read only. Book: 2025-2027 synopsis, Region 4 = printed pp.33-40 (PDF 35-42), regional rules p.34, waters pp.35-40,
in synopsis order. ✓ = the app says what the book says; ✗ = wrong, missing, or not proven. App: staging release
`r-b533cb47afd5` through `province_store`, `Store.answers()` (each part's ends, the rules its ladder lets speak so ✱
inheritance shows, decided answers on chosen days) and `Store.export_subset()` (labels, licences). ✱ marks read from
the PDF glyph U+F0DC and its place on the page.

## Regional rules (p.34)

All ✓: Apr 1-Jun 14 stream closure, Nov 1-Mar 31 trout/char release in streams, single barbless hook in streams,
trout/char 5 (1 rainbow or cutthroat over 50 cm, 2 from streams, 1 bull trout), bass/pike/walleye/yellow perch 0
(closed), white sturgeon 0, burbot 2, crayfish 25, kokanee 15 (none from streams, 5 over 30 cm), whitefish 15,
possession 2 daily quotas, the Kootenay Lake boundaries. The 20-a-year rainbow quota for the Main Body is checked
under Kootenay Lake - Main Body.

## Findings (wrong or unsure)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Asher Creek | No fishing Jun 15-Oct 31 from the mouth to the South Fork; the South Fork point is 3.8 km up the line, about 3.0 km from the lake edge | "No Fishing downstream of South Fork (approximately 5 km from Trout Lake), June 15-Oct 31" (p.35) | Unsure, low: about 3 km against the book's 5. The point is an owner pin in `cuts.json`; worth one look on the map. |
| Bighorn (Ram) Creek | Only the regional rules: "Keep up to 2 a day here" for rainbow and cutthroat on Jul 1 and Sep 15, bait allowed | "A tributary of Wigwam River; see Wigwam River ✱" (p.35); Wigwam River: trout/char catch and release, bait ban (both rows), and No Fishing Sept 1-Oct 31 on the upper row (p.40) | No Wigwam rule speaks on Bighorn Creek. The app gives it Wigwam's Class II licence (as a tributary of the lower row) but none of Wigwam's catch-and-release or bait-ban rules. An angler is told he may keep trout where the book says release. |
| Burton (Trout) Creek | The Jun 15-Oct 31 closure also covers "Caribou Creek slough" | "No Fishing from Woden Creek to Hwy 6 bridge, June 15-Oct 31" (p.35): no slough | The slough is named in neither row. Under Caribou Creek it sits on the closed stretch, but the Burton row reaching it is not in the book. |
| Columbia River | Speed restriction 10 km/h between **Fairmont** and Columbia Lake | "Speed restriction (10 km/h) from **Mud Lake** to Columbia Lake" (p.35) | The start point is a different place name. Unsure that Fairmont and Mud Lake are the same point. |
| Columbia River | "No powered boats — in part: in wetlands", on the whole river, Revelstoke and Trail included | "no power boats in wetlands, no towing and engine power restriction - 15 kW (20 hp), in main channel from Fairmont to Donald" (p.35) | Unsure: the book's list sits in the Fairmont-Donald sentence; the app hangs the wetland ban on every part of the river. |
| Creston Valley WMA waters | The unlimited bass/perch rows reach 30 waters, some as whole creeks: Corn Creek, Boundary Creek "up to the B.C. border", Summit Creek "up to the Liddell Creek confluence", Goat River up to the side channel below Six Mile Creek | "applies to all waters within the CVWMA" (p.36) | Unsure: the WMA boundary is not in the book, and a whole creek may run past it. Check these parts against the WMA polygon. |
| Morrissey Creek, Sullivan River | The ✱ row reaches no other water: in the app's `water_exit` table no water flows into either | MORRISSEY CREEK CW ✱ "No Fishing Sept 1-Oct 31; Trout/char catch and release and bait ban, June 15-Aug 31" (p.38); SULLIVAN RIVER ✱ "No Fishing Sept 1-Oct 31" (p.40) | Unsure: a stream-network question, not a rules error. If streams do join them, they miss the ✱ row. |
| Irishman Creek's tributaries (Allin, Colleen, Keina creeks) | Closed all year | Moyie River ✱: "Irishman Creek (Moyie River tributary) closed all year" (p.38); IRISHMAN CREEK "No Fishing", no ✱ (p.37) | Unsure: the Moyie ✱ carries the Irishman Creek closure on to Irishman's own tributaries; Irishman's row has no ✱. |
| Peckhams Lake | Its rule sits on one of the two "Norbury Lakes" polygons (the one that also carries Norbury (Garbutt) Lake's rule); no lake named Peckhams in the app | PECKHAMS LAKE 4-22 "No powered boats" (p.39); NORBURY (Garbutt) LAKE 4-22 "No powered boats" (p.38) | Unsure the polygon is Peckhams Lake. Both rows say the same thing, so no answer changes, but the map may name the wrong lake. |
| Whiteswan Lake's inlet & outlet streams | Part names: "From the mouth up to the EXCEPT the outlet stream" and "From the EXCEPT the outlet stream up to the Moose Lake outlet" | "No Fishing EXCEPT the outlet stream downstream of the falls 2.4 km downstream of Whiteswan Lake" (p.40) | The rules are right (falls 2.4 km below the lake), but the falls point is named "EXCEPT the outlet stream", so the stretch names on screen are broken words. |
| Whiteswan Lake's outlet stream below the falls | "Closed here." on May 1: the regional Apr 1-Jun 14 stream closure stays, so it is open only Jun 15-Jul 31 | "No Fishing Aug 1-Mar 31, rainbow trout daily quota = 5 (catch and release all other species) when open" (p.40) | Unsure, owner question: the row may mean open Apr 1-Jul 31. Ruling E26 does not say which. |
| Wigwam River (upstream row) | Rule text: "upstream of the access road adjacent to km 42" | "upstream of the Forest Service recreation site adjacent to km 42 on the Bighorn (Ram) Forest Service Road" (p.40) | Words only: the lower row's place words. Same cut, no answer changes. |

## Checked against an owner ruling (not counted as errors)

These read oddly against the plain book, but the app does what `pipeline/docs/RULINGS.md` says.

- Trout Lake's tributaries (about 51 streams, e.g. American, Asher, Benson creeks): Lardeau River ✱'s row climbs
  through Trout Lake, so they are open Apr 1-Jun 14, have no winter release and keep 5 rainbows (American Creek,
  Apr 15 and Jan 15: "Keep up to 5 a day here"). Ruled by T18 ("Climb through every head lake") and T15 (a farther ✱
  row's exemption reaches all its tributaries, said on the water). Still an open owner question in
  `pipeline/docs/BOOK-QUESTIONS.md` (Region 4, Glenn, Wilkie and Asher creeks).
- Slocan Lake's tributaries (about 94 streams): Slocan River ✱'s release, noon-to-midnight closure and bait ban climb
  through Slocan Lake (Avison Creek Jul 1: "Release every one here"). T18. The book's Little Slocan Lake's tributaries
  row, which lifts the Slocan River's ✱ rules above the Little Slocan Lakes, reads the same way.
- Creston Valley WMA and Duck Lake: the CVWMA "no limit" rows reach Duck Lake although the book says "EXCEPT Duck
  Lake"; Duck Lake's own row wins (bass 3, 1 over 40 cm; release May 15-Jun 15; perch 20). Z2 and Z13.
- Lodgepole Creek takes the Elk River's tributaries rows (bull trout release, closed Sep 1-Oct 31) though it flows
  into the excepted Wigwam River. As T5 (Squamish): a creek into an excepted river is still a tributary.
- Flathead River and its tributaries, Kootenay River above Koocanusa, Phillipps Lake: the book's "trout" quota or
  size counts the char too. C2 and C4.
- Kootenay Lake West Arms: the combined kokanee 5 is a note (Q22, P21). Both arms' cards say kokanee kept elsewhere
  count, and the Lower West Arm's says "Kokanee from the Lower and Upper West Arms together: no more than 5 a day."
- Echoes Lakes: the card says "only 1 from both lakes together" (P59). Arrow Lakes' combined kokanee: the card's
  regional line says the 15 counts "across every water in Region 4 you fish today".
- Mobbs Creek, closed all year along its whole length: T9 (a joining water with no row of its own at a confluence
  cut goes with the cut). The Lardeau's bottom sign is "near the confluence of Mobbs Creek". Cultus Creek's Laib
  Creek is closed the same way (T9).

## Checked and right

Page 35: Abruzzi Creek; Akolkolex River ✱ (3 named tributaries inherit); "Alces" Lake (sent to Moose Lake);
Alexander Creek both rows (upper ✱: Summit and West Alexander creeks inherit; lower takes Elk River's tributary rows
where its own row is silent; Michel Creek licence unit); "Alta" Lake; Arrow Lakes and Arrow Lakes' tributaries
(cross references only); Arrow Park (Mosquito) Creek; Baynes Lake; Beaver Creek; Beaver Lake; Bednorski Lake; Big
Fish (Dunbar) Lake; Botts Lake; Box Lake; Bridal Lake; Bugaboo Creek; Bull River ✱ (release on Tie Mill-Aberfeldie
and Van-Galbraith and Quinn Creek, 1 a day none under 30 cm on the other parts, bait ban, tributaries follow their
part, Class II); Cadorna Creek (Elk River unit); Cameron Slough (sent to Lewis Slough); Caribou Creek; Caribou Lakes;
Cartwright Lake; Cedar Lake; Cerulean Lake; Champion Lakes No. 1 & 2; Champion Lake No. 3; Chatter Creek; Cleland
Lake; Coal Creek (Youth/Disabled below the old MF&M bridge at 6.9 km, not Classified); Coffee Creek (falls at 10.8
km); Columbia Lake; Columbia Lake's tributaries (6 named tributaries closed, Dutch Creek not); Columbia River (dam
closure, Robson closure, the exemptions, kokanee 15, walleye 16, pike and bass unlimited below Keenleyside, burbot
release, no towing and 15 kW Fairmont-Donald, Upper Arrow drawdown rows below the Hwy 1 bridge).

Page 36: Connor Lake; Connor Lake's tributaries (Forsyth Creek above the lakes closed Apr 1-Jun 30); Cottonwood Lake;
Crawford Creek (4-6, closed); Crawford Creek (4-33, Jun 15-Oct 31); Cub Lake; Cultus Creek ✱; Deer Creek; Dorothy Lake; Duck Lake
(own rows); Duncan Lake's tributaries (60 waters, Upper Duncan included); Duncan River closure Duncan Dam-Lardeau;
Dutch Creek ✱ (release below Ben Abel Creek, bait ban, burbot release, lifted from the Columbia Lake tributary
closure); East (Fork) White River; Edwards Lake; Elk River upstream of Elko Dam (the four release stretches match
the book's four, 1 a day none under 30 cm elsewhere, bull trout release, electric motor, Class II); Elk River
downstream of Elko Dam; Elk River's tributaries (91 waters; the listed exceptions take their own rows; Coal Creek
below the bridge not Classified); Erie Lake; Findlay Creek ✱; Fisher Maiden Lake; Fording River both rows; Forsyth
Creek; French Slough; Garbutt Lake (sent to Norbury Lake).

Page 37: Goat River ✱ (release Leadville-Cameron mainstem only, bait ban on 35 tributaries but not Kitchener
Creek); Gold Creek ✱; Grave Creek ✱; Grizzly Lake; Haha Lake; Halfway River (falls 10 km above the lake, book says
about 11); Hall Lake; Hellroaring Creek; Hiawatha Lake; Hill Creek; Horseshoe Lake; Idlewild Lake; Illecillewaet
River; Irishman Creek; Jade Lake; Jim Smith Lake; Jordan River ✱ (Kirkup Creek closed); Joseph Creek (not
Classified); Kaslo River; Keen Creek; Kikomun Creek Park (5 lakes); Kinbasket Lake (Bush Arm bridge in words);
Kinbasket Lake's tributaries (102 waters, not the Columbia above the reservoir); Kitchener Creek (open Apr 1-Jun 14,
checked in the decided answer); Koch Creek (sent to Slocan River, checked there); Koocanusa Reservoir; Kootenay
Lake all parts; Kootenay Lake - Main Body (unlimited rods from a boat, kokanee 0, bull trout 1, rainbow 10 any size,
stamp and 20 a year over 50 cm); Kootenay Lake's tributaries (207 waters, not the Kootenay River to the border);
Kootenay River downstream of the Idaho border (closure at Creston, the two exemptions checked in the decided answer
for Brilliant-Corra Linn and the border stretch, burbot release with 75 tributaries, walleye 16 and pike and bass
unlimited below Brilliant Dam); Kootenay River upstream of Koocanusa (bait ban all year, winter release, burbot
release, the two quota stretches, the park part left to Parks Canada, Class II only above the White River);
Kuskanax Creek. Duncan River ✱ (decided answers: below the Lardeau open in spring, rainbow release Nov-Mar
kept, bull trout 2; dam stretch closed); its exemptions do reach its tributaries (Hamill Creek, May 1: keep 5).

Page 38: Lake Revelstoke (Mica Dam closure in words); Lake Revelstoke's tributaries (74 waters); Larchwood Lake;
Lardeau River (the Trout Lake outlet closure, exemptions, rainbow 5, bull trout 2); Larix Lake; Lavington Creek ✱;
Lazy Lake; Leadqueen Lake; Lemon Creek; Lewis ("Cameron") Slough; Lillian Lake; Line Creek ✱; "Little Mitten" Lake;
Little Slocan Lake's tributaries (lifted from Slocan River's closure and release, bait ban); Little Slocan River
(Slocan River's rows below the lakes); Lodgepole Creek both rows (falls split, Wigwam River licence); Lomond Lake;
Loon Lake; "Lost" Lake; Lower Arrow Lake's tributaries (108 waters); Lower Elk Lake; Lower Halgrave Lake; Lund Lake;
Lussier River (three stretches); Mackenzie Creek; "McClain" Lake; McNaughton Lake (sent to Kinbasket); Michel Creek
both rows (upper ✱ with 10 tributaries); Midge Creek ✱; Monroe Lake; Moose ("Alces") Lake; Morrissey Creek's own
rules; Moses Creek; Moyie Lake; Moyie River (bull trout and cutthroat release on 55 tributaries, no powered boats
below the lake bridge); Murphy Creek; Nagle Creek; Nancy Greene (Sheep) Lake; New Lake ✱; Nine Bay Lake; Norbury
(Little Bull) Creek; Norbury (Garbutt) Lake.

Page 39: Norns (Pass) Creek; North Star Lake; North (Fork) White River; Pend d'Oreille River (barbless and spring
exemptions, bull trout release, walleye, pike, perch and bass unlimited, Waneta Reservoir); Pend d'Oreille River's
tributaries (19 waters, Salmo River excepted); Perry Creek ✱; Prattle Creek; Premier Lake (closure and boat rules in
words); Premier Lake's tributaries; Quinn Creek ✱; Revelstoke Lake and its tributaries (sent to Lake Revelstoke);
Rock Island Lake; Rosebud Lake; Rykerts Lake (Rod & Gun Club permission, bass unlimited); St. Leon Creek; St. Mary
Lake; St. Mary River (release on the mainstem, 1 a day on 67 tributaries, bait ban ✱ on 48, Joseph Creek not
Classified); Salmo River (three stretches); Salmo River's tributaries (89 waters); Sam's Folly Lake; Sand Creek;
Sandown Creek; Saugum Lake; Seven Mile Reservoir and its tributaries (sent to Pend d'Oreille); Schroeder Creek;
Silverton Creek; Skookumchuck Creek ✱ (the Sep-Oct closure mainstem only); Slewiskin (Macdonald) Creek ✱; Slocan
Lake; Slocan Lake's tributaries' own row; Slocan River on its own mainstem and on Koch Creek (bait ban only above the
falls) and Lemon Creek; Snow Creek; Snowshoe Lake; Sowerby ("Grundy") Lake; Spillimacheen River; "Spring" Lake;
Steamboat Lake.

Page 40: Summer Lake; Summit Creek ✱ (14 tributaries); Summit Lake; Suzanne Lake; Tie Lake; Tonkawatla (Tum Tum)
Creek; Topaz Lake; Trout Lake (closure in words); Trout Lake's tributaries' own row (50 waters); Twin Lakes; Upper
Arrow Lake drawdown area (2 a day, bull trout 1 over 60 cm, barbless, the three exemptions on the river stretch and
in words on the lake); Upper Arrow Lake's tributaries (314 waters); Upper Elk Lake; Upper Halgrave Lake;
Valenciennes River; Waneta Reservoir and its tributaries (sent to Pend d'Oreille); Wasa Lake; Whatshan Lake;
Whatshan River ✱; White River ✱ (release above the North White, 1 a day below, bull trout release Sep-Oct, bait ban,
Class II); Whiteswan Lake; Whiteswan Lake's inlet & outlet streams (rules); Whitetail Lake; Whitetail Lake's inlet &
outlet streams; Wigwam River both rows (upper ✱ with 4 tributaries); Wilbur Lake; Wilkie Creek; Williamson Lake;
Wilson Creek; Windermere Creek; Windermere Lake; Winlaw Creek; Wood River (Hamber Park part); Woodbury Creek.

## Progress

Done: all 224 Region 4 rows (pp.35-40) and the regional page. 12 finding rows above (each ✗; most are "unsure" by
the brief's rule); 8 more odd readings follow owner rulings, not counted. Second review on PR 1056 applied.
Worst three:
1. Bighorn (Ram) Creek: the book sends it to Wigwam River ✱ (catch and release, bait ban); the app says keep 2 a
   day with bait.
2. Irishman Creek's tributaries (Allin, Colleen, Keina creeks): closed all year by the Moyie's ✱ row, though
   Irishman's own row has no ✱.
3. Whiteswan Lake's outlet below the falls: closed Apr 1-Jun 14 in the app; the book may mean open Apr 1-Jul 31.
