# Gotchas: things that look like a bug, a change or a duplicate, and are not

A gotcha earns a place here when the evidence misleads: the data says one thing and means another. What the code
handles belongs in its comments. Data files and tests cite these headings: keep them.

## Which "including tributaries" rule a stream answers to

The RULINGS T4, T14, T18 amendments (T1053; all-year part proposed) and T19 (T1177: item 1 is "most upstream wins"):

1. **A stream's own row, or the nearer ✱ row, wins on each thing both speak to** (a quota, a release, gear, bait):
   the Duncan's tributaries keep the Duncan's bull trout 2, not Kootenay Lake's tributaries' release
   (`read.ladder.OWN_ROW_BEATS_INHERITED`, `NEARER_ROW_BEATS_FARTHER`, `OWN_ROW_REPLACES_INHERITED`).
2. **A DATED closure inherited from further down still closes**, even a stream with its own row, unless that stream
   is exempt by a printed lift: Christina Creek is closed Jul 25-Sep 15 by the Kettle's tributaries' closure. The Granby is not:
   the book prints it its own closure, in hours, and the owner took the printed one (RULINGS T26).
3. **An ALL-YEAR inherited "No Fishing" yields** to the stream's own water-table row (`r<region>:`, never a zone line)
   or a nearer ✱ row, per fish that row speaks for: Dove Creek reopens for the fish Anderson Lake's ✱ release names
   and stays closed for the rest; Dick Creek, with no row, still closes under Eagle Creek's ✱ "No Fishing"
   (`read.ladder.ALL_YEAR_INHERITED_CLOSURE_YIELDS`; which row counts as "speaking" is still open).
4. **Tributary rules cover streams, never lakes** (RULINGS T1). A walk climbs through a lake to the streams feeding it
   and never covers the lake, except a pond the registry holds as a piece of a stream (an oxbow, a slough lake, an
   unnamed widening): it is the stream. Bowman Slough takes Williston Lake's Zone A rule with its streams.
5. **A whole-water ✱ rule climbs through its head lake** (RULINGS T18): Eagle Creek's "No Fishing" reaches Dick Creek
   above Dick Lake. "Upstream of X" in the book climbs too (T1665); a stretch that ends at a lake stops there; a DFO place on its whole water climbs (T19: its river's own place first).
6. **A lake's tributaries are EVERY inflow, through every lake above** (RULINGS T19): its own line's river too, even
   with a row of its own: Chehalis Lake's "No Fishing" binds the Chehalis above it. A stretch "A from x to y" never takes
   A above x; inlet rows = the walk. **A lake row's printed exception also stops the rows of the lakes below it** (owner
   11-27), only on water reached through it: Lake Revelstoke's and Lower Arrow's bull trout release add nothing above
   Kinbasket; John Hart's and Lower Campbell's closures stop at Buttle's "except Thelwood Creek" (16.3 km, Buttle's r2 closes it all year).
   **Kootenay Lake's "to the U.S. border" is read as all upstream of the lake** (36,007 km back in B.C.: Koocanusa, Elk,
   St. Mary): it looks like an over-wide carve-out; it is the owner's reading (11-27). Water joining a lake row's own stream
   ABOVE its lake is the lake's inflow (Whiteswan's feeders, Hatzic Slough's creeks); Upper Arrow's drawdown stretch is the
   lake, so the Columbia above the Hwy 1 bridge is its inflow, climbing to Kinbasket's exception.
7. **Does a DFO lake place "including tributaries" take the river flowing through the lake? Its creeks yes; on the river
   the river's own place speaks first** (owner 11-27: "make sure that the mainstem ... still overrides the redsand quotas"):
   Redsand and Kitsumkalum lakes' walks reach the Kitsumkalum River; every fish, every day, the river's places answer
   (`salmon.THE_WATERS_OWN_PLACE_SPEAKS_FIRST`); a lake's place answers only what they leave unsaid (none here).

## Questions the owner will put to BC Fish and Wildlife

The questions (the book read two ways; the app is built on the stricter reading) are `pipeline/docs/BOOK-QUESTIONS.md`.
The printed errors are `pipeline/docs/BOOK-ERRORS-FOR-THE-PROVINCE.md`.

## Harrison Lake's lake trout show "hatchery only" (a bare "trout" line covers char)

The row reads "No wild trout over 50 cm, 1 bull trout over 60 cm". A "trout" rule covers char unless char are left out,
and RULINGS C2 leaves out only the char the same row gives its own line, here bull trout. So `harrison_lake.r1` is
`TROUT_CHAR` except `DV`, wild, take 0 over 50 cm: it covers lake trout and brook trout too. Every lake trout the zone
lets you keep is over 50 cm, so a keepable one is a hatchery fish. It looks like a parse error and is the book read the
agreed way (owner 2026-11-23). If "trout" here is ever read as trout only: add `LT` (and `EB`) to `species_except` in
region-2.json.

## An "All" closure against a species row on the same DFO place (the Tatshenshini, the Cowichan)

DFO's table puts an `All` row and a species row on one place with no words saying which wins (`pipeline/deliver/salmon.py`
`_all_closure_wins`, RULINGS L24). **The All CLOSURE wins unless the species row is dated inside the All row's dates.**

- Tatshenshini below the border: `All | Jul 24 to Aug 14 | No fishing for salmon` beside `Coho | Apr 1 to Mar 31 | 2
  per day`. The coho row is DFO's all-year default written loosely; the closure wins.
- Cowichan, 66 Mile Trestle to the Sandy Pool: `All | Sep 1 to July 14 | Open for salmon catch and release` beside
  `Coho | Nov 1 to Dec 31 | 1 per day`. Dated inside the All row, the coho row speaks.

Do not reopen the Tatshenshini's coho because its own row says all year, and do not let an All row that is no closure
swallow a short species opening.

## Kept city-layer names that are not real names

Names are shown as sourced (owner rule): city layers keep any feature that carries a name, so some are asset codes or
designations, and some labels sit on the wrong FWA line. Do not drop or rename them.

- Designations: 154 Burnaby "X Trib.N" ("Stoney Trib.3-1-1-2-2-1"); 17 Port Moody and 16 Squamish "Trib" names.
- Codes: Slvt2; Jr 1-1, Jr 4-1, Jr 4-1-1, Jr 4-1-2, JR Trib. 4; Crabtown Creek T1 (Burnaby).
- Not streams or odd spellings (Squamish): Mamquam Blind Channel Wetland; Logger's Lane Connector and Loggers Lane
  Creek; Mashiter Side Channel.
- Labels on the wrong line: Evans Creek on the Squamish River; Dragonfly Creek on Still Creek; Lost Trib.1 on Austin
  Creek; Stoney Trib.4 on Stoney Creek. Several names on one unnamed line: Beaver
  Creek + Beaver Creek BioPond North + Deer Lake Brook (`356297118`); Beecher + Sunken Engine (`356093488`). Tunnel,
  Turner and Capitol creeks were filed under the Seymour, Noons and "Squatters" creeks by a code fault (T1246).

## Book errata: an MU printed wrong (Mackenzie Creek "4-21" is 4-31)

The book prints MACKENZIE CREEK ("No Fishing", p.38) under MU 4-21; the only Mackenzie Creek is in MU 4-31
(`gnis:12042`). The fix is an override in `data/curated/regulations/book_name_links.json` keyed on the row as printed;
the entry id keeps the printed MU (`r4:mackenzie_creek@4-21`). Do not "correct" the id or the MU in the corpus. Known
errata: **Mackenzie Creek MU 4-21 -> 4-31.** A lake the Atlas leaves unnamed can carry the book's name while the gazetted lake of that name is
elsewhere: Katherine Lake (MU 5-15) is `wbk:329184498`, not GNIS 11358, 111 km away (T1832). Local names of Cariboo lakes: the Land
Use Plan's "Lakes Database" (openmaps `RMP_PLAN_NON_LEGAL_POLY_SVW`), which also placed Frog Lake (MU 5-6). Local names
of all B.C.: the fish database FIDQ (`a100.gov.bc.ca/pub/fidq`, Single Waterbody Query): its name search reads "Alias Names", which no openmaps
layer carries. It placed Redfern Lake (MU 5-15, `wbk:329355288`) and Squirrel Lake (MU 6-1, two lakes: `wbk:329126717`, `wbk:329126778`).

## Two rows the province's August book lost and its December book brought back (Little Qualicum River, Lizard Lake), T1179

Our copy (2025-11-18) prints LITTLE QUALICUM RIVER (1-6) and LIZARD LAKE (1-3); the gov.bc.ca copy edited 2026-08-25 did
not (rendered pp. 18-20), with no notice. The copy edited 2026-12-02 prints both again, in the same words. The owner's
`drop` (2026-11-26) was for the August copy; shown the December one, he answered 2026-12-22 "we should update data so next
build has changes?", read as: adopt the December copy, whose rows both stay live. No `drop` flag was ever written. Both
newer copies print PUNTLEDGE RIVER twice (pp. 19, 20): a re-read must not mint a second Puntledge. The
December copy is THE BOOK since T1179.

## Book errors we found, for the Province

Every printed error or loose print is one entry of `pipeline/docs/BOOK-ERRORS-FOR-THE-PROVINCE.md` (region, row, page,
what is printed, what is wrong, what we do meanwhile, evidence, date, status). Add one there first; the entries below
say how the DATA treats the ones that look like a bug.

## Stellako River opens May 15 (its dates replace the spring closure), P7a

The row prints "No Fishing Nov 15-May 14"; the neighbours print "Nov 15-June 30", so May 14 is read as a replacement
for the spring closure. Owner: "yes to open since it seems to be a replacement closure time to the springf closure."
The Fraser-watershed (Region 6) and Zone A (7A) closures lift from May 15: built in T1177 (RULINGS L27), checked on every section of both parts.

## Region 5's spring closure is lifted only by a row's own closure or "open all year" (P7b)

The closure (p.42) excepts "the mainstem of the Fraser River and other streams listed in the tables". We do not know which
rows count: the tables print no "exempt" line. Owner, strictest reading: lifted ONLY where a row prints its own closure or "open
all year" (whole or part), on that stretch (RULINGS L28); a row with only gear or quota rules keeps it, so Cariboo, the Quesnel below
the Cariboo, Moffat, McKinley, Blue Lead, Little Horsefly, Mitchell and Canim are closed Apr 1-Jun 30 (about 430.8 km). What we are unsure of, asked of the Region 5 office
(BOOK-ERRORS entry 19): whole stream or only the stretch the row describes; park and chain-of-lakes rows; tributaries of a
listed stream. Looks like a wrong closure on a listed stream: it is the strict reading, not a bug.

## Hevenor, Station and Two Mile creeks: trout 1 all year, and the Nov 1-Jun 30 release stays (P7c)

"Open all year; trout daily quota = 1 (no minimum size)" sits under Region 6's "release trout from streams Nov 1-Jun 30".
On Jan 1 both "keep 1" and "release all" speak. Owner: "keep release add to gotchas". The release holds Nov 1-Jun 30.

## Goat River's garbled catch-and-release line is read as the stretch between two creeks (O10)

The row prints "Trout/char catch and release (mainstem only) Leadville Creek Cameron Creek" (Region 4, p.37) with no linking word; the
Findlay Creek row prints "(mainstem only) from ... to ...". Owner: "between the 2 only with a gotcha added". Built (T1177): catch and release
ONLY on the main stem between Leadville Creek (km 33.1) and Cameron Creek (km 42.6); the rest of the main stem takes the regional quota; the
creeks get nothing extra. Before this the whole Goat (86.3 km: the 77.3 km main stem plus 9.0 km of side channels) was catch and release; now 9.5 km keeps it and 76.8 km (67.8 km main stem + 9.0 km side channels) takes the region's quota. A reading, not the book's words: asked of the Province
(BOOK-ERRORS entry 11); evidence `one-offs-evidence/A-goat-river.md`.

## Mine Lake takes Main Lake's rules because FWA calls it Main Lake (O11)

On Quadra Island FWA gives the Mine Lake polygon (wbk:329095512) the name "Main Lake" and the same GNIS id (12126) as Main Lake proper; the gazette's
Mine Lake is an alternate name for that part of Main Lake. So the Main Lake row (bait ban, single barbless hook Nov 1-Apr 30, engine 7.5 kW) binds
both polygons, plus Mine Lake's own engine row. Owner: "keep on both add to gotchas". Not a bug (`test_haynes_and_mine_show_the_engine_limit_once` pins it).

## Hay River basin keeps the stricter rule against the p.63 map (O12)

The Region 7B row "LIARD RIVER WATERSHED (see map on page 63)" (p.65) points to a map that draws everything north of its
dotted line, the Hay basin's Kotcho Lake and Kotcho River included, as "Liard River Watershed" (Province list entry 12). Data uses the true river basin, so all bull trout are released there. Owner: "we
will not add hay basin in for now. leave it stricter". Not an error in the data.

## Two Maka creeks, one rule on both (O14)

"No trout under 25 cm" (Region 3) is bound to both Maka creeks, which are in the same MU. The curated "most likely" is
the Spius Creek one. Owner: "keep on both because they are same MU and everything". Do not remove it from the other.

## Nanaimo River's struck-through "15" (O17)

The row prints "Sept 1-Oct ~~15~~": a 0.14 pt black line (a drawn line, not text) runs through the 15, nothing in its place. Data: Oct 15. Owner: "it is
probably a format issue and is okay". A real end date from the Province would replace it.

## A water's undated hatchery-steelhead quota does not lift the zone's Nov-Jun release (the Kitimat)

The Kitimat prints "Hatchery steelhead (adipose clipped, >50 cm) daily quota = 2" with no dates (p.51); Region 6
prints "you must release: … Trout of any size from streams, Nov 1-June 30" (p.49). Owner ruling: not lifted. Hatchery
steelhead there are catch and release Nov 1-Jun 30 and the 2 applies outside it; only "all year" lifts a dated zone
release (`test_answers_kitimat_steelhead_lift.py`). Keeping one also counts toward the 1-over-50 cm trout limit.

## A row's closed season does not shorten the zone's (the Stein, the Nahatlatch)

The Stein prints "No Fishing Jan 1-May 31"; Region 3 closes every stream Jan 1-June 30. Both hold, closed on the union.
The p.28 line listing "Nahatlatch River … and Stein River: from Jan 1-May 31" sits under Steelhead Management Changes
and is no exception list. A row beats a zone closure only where the book prints an exemption, or a dated release,
opening or quota inside the closure: then on exactly those dates, for those fish (AGENTS 57). Every overlap is listed in
the export's `guide.gotchas.closures_combine`, and the reader decides what each note claims. Before adding a lift, find
the printed words; a row's own season is never them.

## A dated bait ban DOES replace the zone's all-year one (Quatse, Somass, Sproat, Stamp)

The opposite of the entry above. Region 1's bait ban is "all streams of Region 1, all year, with some important
exceptions. Check the tables."; the Quatse prints "Bait ban, May 1-Nov 30", so bait is allowed there Dec 1-Apr 30
(`quatse_river.r4x`). A closure never works this way; a bait ban with "check the tables" does (RULINGS G5; export
`gotchas.dated_bait_ban_replaces_zone`).

## The same closure appears twice, under two sign counts (Skeena @ Kispiox)

DFO words the closure at the Kispiox confluence three ways over the years: "the 4 triangular", "3 white triangular"
and "three white triangular" signs. **They are one zone**, bound to one pair of cuts
(`skeena_river__kispiox_sign_zone_lower` / `_upper`). A DFO locator id is a fingerprint of `section|water|specific_area`,
so re-worded scope text (even a trailing `.`) mints a new locator that looks like a new regulation. Same water, same
section, same rules, landmark in the same place: one zone, recorded with `duplicate_of` + `duplicate_confirmed`. The
400 m either side of the confluence is an assumption (the radius of comparable Region 6 mouth closures);
`spatial_caveat` stays set until someone pins the signs.

## Sheldens Creek is a name we assumed

DFO's Region 6 rules name "Sheldens Creek" (Moresby Island); no FWA water carries the name. Blue line 360846083
(`wsc:950-016367`) into Sheldens Bay carries it, because the forest roads around it do ("SP 19(1) TO SHELDONS",
SHEL100-103). The owner accepted it at low confidence; no map, gazetteer or DFO source names the line. It is a
`name_variants.json` record (so the line and the hand-drawn estuary channel are one item); the
`found_name_calls.json` accept stays. If a source names another stream "Sheldens Creek", recheck this first; never
treat it as confirmed in audits or matching.

## Zymoetz (Copper) River: which power line crossing, and where Zymoetz Canyon is (6.1 km, no sign seen)

Owner, 2026-12-22, shown the evidence below: move the Jan 1-June 15 line to the first power line crossing ("Yes, move it"), and
the canyon signs are "In the gorge above the 6 km power line". His note: "this is tricky could we add this with the evidence to
the gotchas both sides should be represented." He had first kept 18.3 km, then asked to undo it.
Region 6, printed p.54 (PDF 60):
"No Fishing between fishing boundary signs in Zymoetz Canyon", and "No Fishing upstream of fishing boundary sign at the
transmission line crossing (located downstream of Zymoetz Canyon), Jan 1-June 15". Nobody has seen a photo of either sign.

**Before the move:** both rules started at the owner's pin of 2026-08-09, 18.3 km up (`zymoetz__zymoetz_canyon_lower_entrance_transmission_line_sign`),
and the canyon ended at 19.4 km. A release built before PR 1224 still reads that way. **Why it misleads:** BC Hydro's 500 kV line crosses the river at 6.1, 18.3, 21.3 and
46.9 km (OpenStreetMap way 293843041), so a pin on "the crossing" can look right at the wrong one.

- **For 6.1 km:** the Province's [1997 steelhead report](https://a100.gov.bc.ca/pub/acat/documents/r2599/sk102_1112142509052_3d5a88b121d64318853db6ea14720bad.pdf)
  describes this rule: "restricting angling upstream of the transmission line crossing at 6 km" (PDF p.63), closed from
  January 1, 1997. It puts the canyons at "6.4 and 9.6 km upstream of the Skeena confluence" (PDF p.17).
- The federal map (Toporama) shows a narrow river with rapids at about 6 to 8 km, and a wide one with gravel islands at 18 km.
- Not proof of a name: BC Geographical Names once had "Little Canyon" at 54.5220, -128.4100, 0.2 km above the first crossing
  (names/53235). It came from a 1943 map and was rescinded in 1991: local people use the name only for the Skeena's canyon at
  Terrace, and the Zymoetz's canyon "is not known by any particular name".
- **For 18 km:** Fig. 2 of the [1978 report](https://a100.gov.bc.ca/pub/acat/documents/r1615/sk22_1097772513201_6573e4d093a1465b96bae1d77ec9120f.pdf),
  a hand-drawn map, hatches the signed canyon between Eight Mile and McNeil creeks. It is older than the Jan 1-June 15 rule.
- The river is narrow again just above the 21.3 km crossing. No source ties that place to either rule.

**What he picked:** the Jan 1-June 15 closure starts at 6.1 km (12.2 km more is closed), and about 2.3 km of the lower gorge closes
all year. The 18.3-19.4 km stretch stays closed all year too, until the Skeena office says where the signs are
(`BOOK-QUESTIONS.md`). That is the stricter reading of both rows; if the 1978 map is right, the app closes too much.

## Kinbasket Lake's 200 m at the Bush River bridge is the lake's, not the river's

Region 4, printed p.37 (PDF 39), the row of KINBASKET (McNaughton) LAKE: "No Fishing within 200 m of Bush-Sullivan Road Bridge in Bush Arm". The
bridge crosses the mouth of the Bush River (-117.36595, 51.80761: the "BUSH RIVER" and "SULLIVAN" sections of B.C. forest road 7521), so about 260 m
of the river lies inside the circle. Asked if it counts for the river too, the owner said No, 2026-12-22: "maybe add to gotcha tho."
**Built:** a note on the lake only; the Bush River says nothing. **The other reading:** a circle round a bridge does not stop at the river's
mouth, so the stricter app would put the note on the river too. Nothing the Province prints settles it.

## Tatsatua Creek is closed below Tatsamenie Lake, not above it

Region 6, PDF page 60, the row of TATSATUA CREEK (formerly known as Tatsamenie Lake's outlet streams), 6-26: "No Fishing from Dec 1-June 30 and Aug
20-Sept 15". The official name runs through the lake, so the creek above it is Tatsatua Creek too, 10.5 km of it. Asked if the closure covers that
part, the owner said No, 2026-12-22: "add to gotchas". He had ticked the row on 2026-10-29. **Built:** only the creek below the lake is closed,
because the row's own old name is the lake's outlet. **The other reading:** the row names the whole creek and prints no limit, so the stricter app
would close the 10.5 km above the lake too, on the same dates. Only the Province can settle it.

## City bylaws we could not read one way (Latimer Lake, and eight more places)

Found by the city rules research of 2026-12-22 (T981, T1723). The plan was to ask each city. The owner, 2026-12-23: "both of these should be marked
in gotcha and left alone for now". **Built:** the app says nothing about any of them, so each reads by the B.C. rules, and nobody is asked.
**The other reading** is stricter: the bylaw bans fishing there.

- **Latimer Lake, Surrey:** By-law 13480, s. 34(a) bans to "fish or angle in any lake or stream" without permission "except in an area designated and
  posted". The city's fishing page does not name this lake, but people do fish there, so an area may be posted.
- **Central Park ponds, Burnaby:** Bylaw 7331, s. 4, "or fish in any lake or stream in any park without the special permission of the Administrator".
- **Port Hardy:** Bylaw 19-2005, s. 3(e), "or fish in any river, pond, lake or stream in any park".
- **Port Moody:** Bylaw 3321, s. 10.1(f), "fish from, or adjacent to, any Park", June 1 to October 1. It sits under the rules for beaches and pools.
- **Langley Township:** Bylaw 6059, s. 5.43 bans it unless a place is designated or a federal or provincial permit allows it. We do not know if a
  fishing licence is such a permit.
- **Courtenay** (Bylaw 3121, s. 6.5(a)(ii)) and **Victoria** (Bylaw 07-059, s. 14(1)(h)): the words are "catch", never "fish". They may only protect wildlife.
- **Holland Lake, Ladysmith:** only a water report of 2017 says that posted signs prohibit fishing.
- **Lower Pitt River:** the port's rules (SOR/2000-55) allow fishing only "in a designated area", and no list of those areas was found.

## 22 signs and falls that no record places (all kept where they are)

Found by the evidence search of 2026-12-22 (every cut, B.C. reports, maps, photos). The owner, 2026-12-24, picked "Write them in the gotchas,
and leave the app as it is" and added: "We want to hunt harder for them." **Built:** nothing changes. Each line says what is wrong if the other
reading is the right one. Before you move one, look for newer evidence in the cut's `_note`.

- **Adams River,** signs near the viewing platforms, lower end: if the sign is farther down, closed water reads open Sep 1 to Oct 31.
- **Atnarko River,** signs near the park campsite: 300 m to 2.7 km may read closed that is open, or a piece below the campground reads open.
  Looked at again 2026-12-24 ("We should look more"): the 1977-78 book (B.C. report 21628) says "fishing boundary signs at the mouth of Young
  creek", the 1978-79 book "signs located near the Atnarko Provincial Campsite", marked as changed. Young Creek (2.4 km up) is about 2 in 10,
  so our point stays. To settle it, ask the park rangers at Stuie or the fisheries office in Williams Lake: "Do the fishing boundary signs on
  the Atnarko stand at the campground or up at Young Creek, and can you send a photo with its GPS position?"
- **Brem River,** 1st falls: the closed 100 m sits at marks 1,686 to 1,786 m. For the lower falls it is about 1,495 to 1,595 m.
- **Halfway River (Peace),** signs 5 km up: counted from the new bridge and not the old mouth, 1.3 to 2.1 km more is closed Mar 1 to Jun 30.
- **Nass River,** the signs below the Meziadin (two cuts, the B.C. row and DFO's rows): we use the mouth itself, so the water from the signs up to it reads open.
- **Wahpeeto Creek,** falls 4.5 km up: we close below the upper falls. The lower falls or the foot of the gorge fits too.
- **White River,** signs at the viewing pool: we close marks 741 to 941 m. If the signs are wider apart, closed water reads open.
- **Weston Creek,** signs near the mouth: nearer the lake, up to 400 m reads open Apr 1 to Jun 30 that is closed.
- **Yakoun River,** signs 13 km below the lake: about 325 m below our point may read open Oct 1 to Apr 30. If Ghost Creek is meant, 220 m reads closed that is open.
- **Little Campbell River,** signs above Stayte Road: we count 200 m. Higher signs mean more closed water Aug 15 to Sep 30.
- **Campbell River,** sign at the cement block: farther down, the river below our point needs the closure too, Aug 1 to Oct 31.
- **Kuskanax Creek,** falls 1 km above Gardiner Creek: 200 to 250 m too much closed, or 587 m too little (the printed 1 km).
- **Coal Creek,** Old M.F. & M. Railway bridge: for the upper crossing, 2.2 km more takes the row's youth and disabled rule.
- **Skeena River** above the Babine (DFO, sockeye): a point just above the mouth would close up to 2.3 km more, Jul 10 to Aug 27.
- **Kasiks River,** signs below the Upper Pool: see the next entry. At the bend pool, 415 m more is closed to coho Sep 1 to Oct 31.
- **Gagnon Creek,** signs near its mouth: at a bridge, 1.5 to 1.9 km reads closed Apr 1 to Jun 30 that is open. At the lake, 200 m reads open that is closed.
- **McRae Creek,** falls 4 km up: we close 2.05 km. The upper falls adds 147 m, the printed 4 km adds 1.95 km, and a 1973 survey puts them up to 0.9 km lower.
- **Cranberry River,** lower end of the canyon: a lower sign means closed water reads open. The foot of the narrow channel frees about 180 m.
- **Coffee Creek,** falls 10 km up: at the lower falls, 3.4 km reads closed that is not.
- **Heber River,** top of the lower canyon: the printed 1.3 km gives our point, the canyon itself ends 170 m lower. Nothing closed reads open.
- **Little Qualicum River,** falls in the park: we take the longest closure. For the lower falls, 680 m reads closed Dec 1 to May 31 that is open.

## Brunette River reads open for 264 m below Cariboo Dam: ask the Region 2 office

The book (PDF page 24): "No Fishing upstream of Burnaby Lake or from Cariboo Dam to Salamander Creek". Salamander Creek joins 498 m **above** the
dam, so the 264 m from the dam down to the Cariboo Road bridge are open. **The other reading:** they are still closed. The books of 1959 to 2017
closed exactly that piece ("No Fishing from Cariboo Dam to Cariboo Rd"), and the 2019 book called the change a "Lengthened segment of the Brunette
River No Fishing area", not a moved one.

The owner, 2026-12-24: "Leave it but add a gotcha for this so I know to ask region office". **Built:** nothing changes, the 264 m read open.
**To ask the Region 2 fisheries office:** is the Brunette River still closed between Cariboo Dam and Cariboo Road?

## St. Leon Creek is closed to the upper falls, not to St. Leon Falls

The book (p.39) closes it "downstream of barrier approximately 1 km upstream of the Hwy 23 bridge". Two falls could be meant:
St. Leon Falls (OpenStreetMap, 8 m high, 531 m above the bridge) and the falls of B.C.'s fish obstacle record 23542 (1974
survey, 1,051 m above it). We think the lower one is more likely the barrier, but could not prove it. Owner 2027-01-02
(`hunt4-st-leon`): "The upper falls", until the Province tells us (`BOOK-QUESTIONS.md`). That is the stricter reading: about
520 m more are closed. The cut's id still says `st_leon_falls`.

## The Kasiks "Upper Pool" is a place we inferred

DFO splits the Kasiks for coho at "fishing boundary signs located below the Upper Pool"; no source names or places the
pool. The proposed cut (`kasiks_upper_pool_signs`) takes it as the pool at the foot of the river's one barrier, the
canyon falls at FWA km 17.6-18.4, with the signs at its tail-out (km 17.65 on blk 360879632; medium confidence; the
weaker alternative is the confluence pool about 300 m lower). A mismatch with signs on the ground means the inference
was wrong. Replace it only with a stated sign position (DFO Terrace or Prince Rupert), never another guess.

## DFO place words that do not fit the ground, kept as they are on the owner's word

Each looks like a labelling mistake when measured; each was shown to the owner and kept. A change needs a new source
and his word.

- **Kanaka Creek, "112th Street bridge"** (2): the only crossing is 112 Avenue; the cut sits there.
- **Kispiox, "signs near the Kispiox River Resort"** (6): placed at the Kispiox River Lodge, 13.7 km up, low
  confidence, until DFO Smithers confirms.
- **Lower Shuswap closed stretch, "one km"** (8): the printed points are 1,738 m apart in a line and 2,075 m along the
  river; the printed points stand.
- **Stamp Falls** (1): "500 m below the fishway" and "225 m below Deer Creek" disagree; the fishway measure is kept.
- **Somass, "Paper Mill Dam upstream approximately 0.5 km to Collins Farm"** (1): DFO's distance and corner win over the
  book's "approximately 1.0 km" (owner 2026-12-24, RULINGS E74).
- **Thompson closed area at Juniper Beach, upper end** (3): "approximately 4 km" above the lower signs is used, not the
  point 1.5 km below Juniper Beach Park (it errs toward closed).
- **Bulkley, two "all tributaries" rows** (6): one leaves out only the Suskwa, the other the Morice, the Suskwa and Two
  Mile Creek. They are two places, read word for word.
- **Sheldens Creek, the bridge** (6): the creek is drawn on by hand (added stream `-2400000001`, source `manual`,
  `data/curated/waters/manual_streams.geojson`) from the FWA line's mouth through the salt marsh to the SPUR 14 road
  crossing near the sea (53.14746 N 131.76003 W), with the tidal limit a `cut` at that bridge
  (`waters/tidal_limits.json`, low confidence). Which marsh channel carries it is a reading of imagery. The literal Spur
  19 crossing, 3.4 km up, keeps the unbound cut `sheldens_creek__spur_19_bridge_site` should DFO place the signs there.

## A side-channel part whose name says no distance is not unmeasured (the Skeena at the Exchamsiks)

The Skeena's one side-channel-only part (section 360216952:1017, T1240) reads with no km, yet the bundle measures its
join (`section_join`, 67,917 m, "nearest") and the export's run carries 67.92 km. The words leave a distance out on
purpose when a water has ONE such part (`builders.py` SIDE_APART; the owner: "most seperate ruled side channel shouldnt
need addition differentiation"). A water with two side-only parts and no join measured is the case that stops the build.

## Culvert 7545's stream name shows "F ���..." (DataBC's own bytes are broken)

PSCIS crossing 7545 (`WHSE_FISH.PSCIS_ASSESSMENT_SVW`) has the stream name `F ` + eight U+FFFD + `405 (7.79k)`. DataBC
itself holds the broken bytes, so a refetch cannot repair it (T1591). Seven more rows have U+FFFD in
ASSESSMENT_COMMENT (crossings 7018, 7020, 7369, 7381, 7584, 7590, 8430: lost apostrophes and dashes). The 8 are kept as
they are on the owner's word (2026-12-14), and not reported to DataBC. The PSCIS fetch (`data/fetch_data.py`,
`PSCIS_KNOWN_BROKEN_TEXT`) lets exactly these 8 (crossing id, column) pairs through and raises on any other U+FFFD.
