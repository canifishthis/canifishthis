# Regs audit, Region 4 (Kootenay): what the app shows vs the synopsis

Owner, 2026-12-17: "Compare what the app shows (https://data-staging.canifishthis.ca/release/manifest.json -> the
regs-<R> file) against the synopsis (data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF
directly: never start from the parsed rows and look for confirmation. Per water: limits, sizes, dates/closures,
gear/bait, species, and where the rule starts and ends. Unsure counts as ✗, never \"?\". Change nothing under data/."

Read only. Book: synopsis 2025-2027, Region 4 = printed pages 33-40 (PDF 35-42): map p.33, regional rules p.34,
water tables pp.35-40. Waters in synopsis order. ✓ = the app says what the book says; ✗ = wrong, missing, or not
proven.

App side: staging release `r-b533cb47afd5` (regs-4 sha256 `f94a2448fbc7…`), reassembled with
`pipeline.deliver.store.release.province_store` and read through `Store.answers()` + `Store.export_subset()`:
each water's parts (where a part starts and ends), the rules each part's ladder lets speak (so a tributary that
inherits a ✱ row shows up), the rule labels and fields, and the licensing (Classified Waters) per part.
The ✱ (includes tributaries) marks were read from the PDF glyph U+F0DC with its position on the page.

## Regional rules (p.34)

All ✓: Apr 1-Jun 14 stream closure, Nov 1-Mar 31 trout/char release in streams, single barbless hook in streams,
trout/char 5 (1 rainbow or cutthroat over 50 cm, 2 from streams, 1 bull trout), bass/pike/walleye/yellow perch 0
(closed), white sturgeon 0, burbot 2, crayfish 25, kokanee 15 (none from streams, 5 over 30 cm), whitefish 15,
possession 2 daily quotas, the Kootenay Lake boundaries. The 20-a-year rainbow quota for the Main Body is checked
under Kootenay Lake - Main Body.

## Findings (wrong or unsure)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|
| Asher Creek | No fishing Jun 15-Oct 31 from the mouth to the South Fork; the app puts the South Fork 3.8 km up from the mouth | "No Fishing downstream of South Fork (approximately 5 km from Trout Lake), June 15-Oct 31" (p.35) | Unsure: the split is 3.8 km up, the book says about 5 km. Check the South Fork point on the map. |
| Bighorn (Ram) Creek | Only the regional rules: "Keep up to 2 a day here" for rainbow and cutthroat on Jul 1 and Sep 15, bait allowed | "A tributary of Wigwam River; see Wigwam River ✱" (p.35); Wigwam River: trout/char catch and release, bait ban (both rows), and No Fishing Sept 1-Oct 31 on the upper row (p.40) | No Wigwam rule speaks on Bighorn Creek. The app gives it Wigwam's Class II licence (as a tributary of the lower row) but none of Wigwam's catch-and-release or bait-ban rules. An angler is told he may keep trout where the book says release. |
| Burton (Trout) Creek | The Jun 15-Oct 31 closure also covers "Caribou Creek slough" | "No Fishing from Woden Creek to Hwy 6 bridge, June 15-Oct 31" (p.35): no slough | The slough is named in neither row. Under Caribou Creek it sits on the closed stretch, but the Burton row reaching it is not in the book. |
| Columbia River | Speed restriction 10 km/h between **Fairmont** and Columbia Lake | "Speed restriction (10 km/h) from **Mud Lake** to Columbia Lake" (p.35) | The start point is a different place name. Unsure that Fairmont and Mud Lake are the same point. |
| Columbia River | "No powered boats — in part: in wetlands", on the whole river, Revelstoke and Trail included | "no power boats in wetlands, no towing and engine power restriction - 15 kW (20 hp), in main channel from Fairmont to Donald" (p.35) | Unsure: the book's list sits in the Fairmont-Donald sentence; the app hangs the wetland ban on every part of the river. |
| Creston Valley WMA waters / Duck Lake | Duck Lake's answers are right (bass 3, 1 over 40 cm; release May 15-Jun 15; perch 20), but the CVWMA "no limit" bass and perch rows also reach Duck Lake, and the "why" steps say the bass closure is "Lifted by Creston Valley Wildlife Management Area (CVWMA) Waters" | CVWMA: bass and perch unlimited "EXCEPT Duck Lake (see separate entry)" (p.36) | The CVWMA row is not supposed to reach Duck Lake at all. The answer is saved by Duck Lake's own row; the explanation cites the wrong row. |
| Creston Valley WMA waters | The unlimited bass/perch rows reach 30 waters, some as whole creeks: Corn Creek, Boundary Creek "up to the B.C. border", Summit Creek "up to the Liddell Creek confluence", Goat River up to the side channel below Six Mile Creek | "applies to all waters within the CVWMA" (p.36) | Unsure: the WMA boundary is not in the book, and a whole creek may run past it. Check these parts against the WMA polygon. |
| Cultus Creek, Morrissey Creek, Sullivan River | The row's rules reach no other water | CULTUS CREEK ✱ "No Fishing downstream of Laib Creek" (p.36); MORRISSEY CREEK CW ✱ "No Fishing Sept 1-Oct 31; Trout/char catch and release and bait ban, June 15-Aug 31" (p.38); SULLIVAN RIVER ✱ "No Fishing Sept 1-Oct 31" (p.40) | Unsure: the row has ✱, but no tributary inherits it. Either no named stream joins, or the tributaries are missing. |
| Echoes Lake (near Kimberley) | Each of the two Echoes Lakes: 1 trout/char a day (none under 50 cm) | "trout/char daily quota = 1 in the aggregate from both lakes (none under 50 cm)" (p.36) | The app does not say the 1 is shared by both lakes, so an angler can read it as 1 from each lake. |
| Flathead River, Flathead River's tributaries, Kootenay River (upstream of Koocanusa), Phillipps Lake | "Trout and char other than Dolly Varden/bull trout — 1 per day (none under 30 cm)" | Flathead: "Trout daily quota = 1 (none under 30 cm)" (p.36); Kootenay: "no trout under 30 cm and no bull trout under 75 cm" (p.37); Phillipps: "Trout daily quota = 2" (p.39) | The book says trout. The app adds the char (brook trout, lake trout) to the 1-a-day limit. Unsure which is meant. |
| Kootenay Lake - Upper West Arm and Lower West Arm | Each arm: kokanee 5 a day on its open days. The book's NOTE became a second copy of the Lower West Arm's "Kokanee — 5 per day, on Saturdays and Sundays" (and part of the Upper West Arm's 5-a-day rule) | "NOTE: The combined daily quota for kokanee from the Upper West Arm (when open to kokanee harvest) and the Lower West Arm (when open to kokanee harvest) cannot exceed 5" (p.37, both rows) | The shared limit is lost: on Apr 1-3 or Jul 1-2 that fall on a weekend, the app lets an angler read 5 from each arm, 10 in all. |
| Irishman Creek's tributaries (Allin, Colleen, Keina creeks) | Closed all year | Moyie River ✱: "Irishman Creek (Moyie River tributary) closed all year" (p.38); IRISHMAN CREEK "No Fishing", no ✱ (p.37) | Unsure: the Moyie ✱ carries the Irishman Creek closure on to Irishman's own tributaries; Irishman's row has no ✱. |
| Mobbs Creek | Closed all year, the whole creek | Lardeau River ✱: "No Fishing downstream of fishing boundary signs at Trout Lake outlet, to fishing boundary signs approximately 600m downstream near the confluence of Mobbs Creek" (p.38) | Unsure: the 600 m closure is carried to all of Mobbs Creek because it joins at the bottom sign. The book does not close Mobbs Creek. |
| Lodgepole Creek (both rows) | Also takes Elk River's tributaries rows: bull trout release all year and No fishing Sep 1-Oct 31 (the upper row's "1 a day" then cannot include a bull trout) | Elk River's tributaries: "EXCEPTIONS - SEE SEPARATE LISTINGS FOR ... Wigwam River" (p.36); Lodgepole Creek rows, Wigwam River licence (p.38) | Unsure: Lodgepole flows into the Wigwam, which the Elk River's tributaries row excepts. The app excepts the Wigwam itself but not the Wigwam's own tributaries. |
| Peckhams Lake | Its rule sits on one of the two "Norbury Lakes" polygons (the one that also carries Norbury (Garbutt) Lake's rule); no lake named Peckhams in the app | PECKHAMS LAKE 4-22 "No powered boats" (p.39); NORBURY (Garbutt) LAKE 4-22 "No powered boats" (p.38) | Unsure the polygon is Peckhams Lake. Both rows say the same thing, so no answer changes, but the map may name the wrong lake. |
| Slocan Lake's tributaries (about 94 streams: Avison, Beatrice, Bettina, Burkitt, Cory creeks and more) | Slocan River ✱'s row reaches them through Slocan Lake: trout/char release all year, closed Jul 15-Aug 31 from noon to midnight, bait ban Jun 15-Oct 31 (Avison Creek Jul 1: "Release every one here") | Slocan Lake's tributaries: "Bull trout catch and release" (p.39); Slocan River ✱ (p.39) | Same question as Trout Lake's tributaries (next row): the river's ✱ row passes through the lake. Here it makes the lake's tributaries stricter than their own row. |
| Trout Lake's tributaries (about 51 streams: American, Asher, Benson, Bigger, Bunker Hill, Glenn creeks and more) | Lardeau River ✱'s row reaches them through Trout Lake: open Apr 1-Jun 14, no winter release, keep 5 rainbow trout a day (American Creek on Apr 15 and Jan 15: "Keep up to 5 a day here"). Duncan River ✱'s bait ban reaches them the same way | Lardeau River ✱: "Exempt from spring closure (Apr 1-Jun 14), exempt from trout/char release (Nov 1-Mar 31)"; "Rainbow trout daily quota = 5" (p.38). Trout Lake's tributaries: "Bull trout catch and release" only (p.40); the region: streams closed Apr 1-Jun 14, trout/char release Nov 1-Mar 31, 2 a day from streams (p.34) | Unsure, high impact. The app carries a river's ✱ row upstream through a lake to the lake's own tributaries, which the book lists under the lake ("check ... under both the name of the tributary and the name of the lake", p.34). If the ✱ stops at the lake, the app opens about 51 streams in the spring closure and lets anglers keep 5 rainbows a day where the book says 2 (and release in winter). Against this: the book's Little Slocan Lake's tributaries row exempts them from Slocan River's ✱ closure, as if the ✱ did pass through a lake. |
| Upper Arrow Lake (drawdown area) | Regional kokanee 15 a day on each of Lower Arrow Lake, Upper Arrow Lake and the drawdown area | "the combined daily quota for kokanee in Lower Arrow Lake, Upper Arrow Lake and the drawdown area is the regional daily quota on page 34" (p.40) | The shared limit is not said, so 15 can be read as 15 from each. |
| Whiteswan Lake's inlet & outlet streams | Part names: "From the mouth up to the EXCEPT the outlet stream" and "From the EXCEPT the outlet stream up to the Moose Lake outlet" | "No Fishing EXCEPT the outlet stream downstream of the falls 2.4 km downstream of Whiteswan Lake" (p.40) | The rules are right (falls 2.4 km below the lake), but the falls point is named "EXCEPT the outlet stream", so the stretch names on screen are broken words. |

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
Crawford Creek (4-6, closed); Crawford Creek (4-33, Jun 15-Oct 31); Cub Lake; Deer Creek; Dorothy Lake; Duck Lake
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

Done: all 224 Region 4 rows (pp.35-40) and the regional page. 19 finding rows above, covering single waters and groups
of waters (each ✗; many are "unsure" by the brief's rule).

Worst three:
1. Trout Lake's tributaries (about 51 streams): the app opens them Apr 1-Jun 14 and lets anglers keep 5 rainbows a
   day all year, by carrying Lardeau River's ✱ row through Trout Lake. If the ✱ stops at the lake, these are wrong
   open answers. The same pass-through makes about 94 Slocan Lake tributaries catch-and-release.
2. Bighorn (Ram) Creek: the book sends it to Wigwam River ✱ (catch and release, bait ban); the app says keep 2 a
   day with bait.
3. Kootenay Lake's Upper and Lower West Arms: the combined kokanee limit of 5 is lost (5 from each arm on shared
   open days), and the Arrow Lakes' combined kokanee limit is not said either.
