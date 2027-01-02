# Owner rulings: audit batch 2

Part of [the owner's standing rulings](../OWNER-RULINGS.md): his words, verbatim. Moved from that page unchanged,
so "above" may mean an earlier page: names-and-tributaries, audit-batch-2, audit-batch-3, return-batches, in that order.

## Audit rulings, batch 2 (2026-11-26, T1177)

His words, verbatim. The data change is the line after "Build:"; all of it rides the one audit data build inside the
0.10.0 re-cut (T1177), with an answers diff per change. His answer to "when": "Inside the 0.10.0 re-cut".

### Principles that came out of the audit
- **The walk continues through lakes** (P1, above); an upstream row replaces an inherited rule only if it targets the
  same item; orthogonal rules stack (P1 follow-up: "Yes, the ruling stands").
- **The printed MU identifies, it does not authorise** (P3, above). A row is never limited to its unit; a region
  limits a row only sometimes (the Fraser).
- **Fixes go in at the extent level, no special cases** (P5, P6b, O13): a change to an extent op, never a code path
  for one water.
- **An MU-boundary river is in both units** (Campbell River, above; D1 of the audit).
- **One tributary logic across the board, book and DFO**: "unless you have exact dfo words saying what they mean by
  tributaries we should have a single tributary logic that is the saame across the board." Build: DFO places climb
  head lakes like the book's rows, unless DFO's own written definition says otherwise (look for DFO's exact words first).

### P5: a tributary at a row's boundary point
"yes to leave out x unless including is what i want but we need to implement it in the extent level like by having
changes to op maybe? need it to be low level". Build: X (and its tributaries) is left out of "upstream / downstream of X"
unless the row says "including"; an extent op, not a special case (16 cases by the audit's count).

### P6a, P6b: notes and spot rules stop walking
P6a: "Facilities and 'please note' lines (Recommended)". Build: they stop inheriting the tributaries mark.
P6b: "yes to recommended but please only change extents to make it happen". Build: the 4 spot closures and the Bulkley
method rule stay inside the spot; boat rules keep walking; extents only.

### P7a: Stellako opens May 15
"yes to open since it seems to be a replacement closure time to the springf closure. add to gotcha too and make sure it
if lifted properly". Build: the row's Nov 15-May 14 replaces the spring closures; open May 15; GOTCHAS entry; verify the lift.

### P7c: Hevenor, Station, Two Mile
"keep release add to gotchas". Build: the Nov 1-Jun 30 trout release stays; GOTCHAS entry.

### P8: steelhead on lakes
"Rows + the region box + Tenas (Recommended)". Build: the lake copies bind to lakes whose rows mention steelhead, the
lakes a region's steelhead box names, and Tenas.

### P9: marshes are lakes
"Treat marshes as lakes". Build: the 16 marsh and swamp waters of 7A (and any other region's) take the lake rules.
Built 2026-12-22 (T1179, RULINGS K12): the 45 named waters FWA draws as wetlands (marshes,
swamps, bogs and ten named Lake) are lakes in the registry; live at the next atlas build. T1177 was closed without it.

### P10: the seven out-of-unit bindings stay
First: "we should have an agent audit these and build evidence in all directiosn and look for alternatives then i will
review". After the evidence: "i agree with the 7 items can you add all the info to the notes? so we dont have to
refined it. also could add to gotchas in a way that if we wanted to compile errors we found to send to gov it was easy."
Done: the seven overrides (Lynx, Chubb, Bridal, Hiawatha, Emerald, Nation River, Ellison) keep their bindings and carry
the evidence in their notes; the errors are listed in `pipeline/docs/BOOK-ERRORS-FOR-THE-PROVINCE.md`.
P10b, the cross-unit check: "Yes, report only (Recommended)" (per row-and-water pair, an exceptions file, report only
until the rebinds land).

### P11: the August 2026 book
"adopt it eexcept we dont need a parser run you can run a subagent to produce the changes then youi can audit it and
make sure it parsed it right. drop the dropped rows by adding a drop boolean to the entries witrh a note why. also can
we add gotchas for them being dropped with info." Build (T1179): no parser run; a sub-agent applies the changes by
hand, the planning chat audits; Little Qualicum River and Lizard Lake are dropped with `drop` plus a note; GOTCHAS entry.
**2026-12-22**, shown the changes and the newer December 2 copy, which prints both rows again: "we should update data so
next build has changes? 2. become yearly. 3. should use new rule". Read as: (1) adopt the December copy, nothing dropped, and
edit the data now; (2) the July 30-Sept 15 closures the book now prints are yearly rules, not banners; (3) the Granby uses its
own new noon-to-midnight closure, not the Kettle's tributaries' all-day one (RULINGS T26). Built in T1179.

### DFO tributaries at head lakes
See the principle above (one tributary logic). Build: T1177.

### The Kitsumkalum mouth (T1259, 2026-11-27)
"the signsd for th emouth are really just saying that the mouth makes kitsumkalum include the braiding next to it on the skeena if that makes sense. it doesnt mean the mainstem of the skeeen is included in kitsumkalum only the sidechannel braiding there."; (Asked whether the Kitsumkalum's salmon bait line on the braids and the Skeena's new 23rd part, the braids as "Side channel, 121.3 km from the mouth" under option A as first built, were fine): "thos e braids should be added as name variants of the stream and be moved to the stream instead of being part of the skeena all the way dopwn to the build step? "; with the A/B picture: "B: the braids become Kitsumkalum water" (the four stricter book rules shown). The creek and its feeder that join the braids (2.57 km), asked 2026-11-28 ("Stay a Skeena tributary (Recommended)" / "Kitsumkalum tributary" / "Wait for the size answer"): "Kitsumkalum tributary". RULINGS E34.

### T1084: creeks with no bank in the data
"Record the method, build nothing (Recommended)". The 98 %-accurate geometry method is kept for the day a case appears. A one-bank place's creek whose side cannot be read (T1029, 2026-11-27): "keep it closed (for trib rules i assume) but one thing to note we should add a thing that warns us if this is ever a thing".

### Side-channel labels
"all of them now. also we need to make sure th ui still says if it is in an area in the subtitle in the app so a user
knows eco reserve or park or whatever in those cases. (like how sections use start and end to create subtitle. we need
this to be universal and cleanly produced the same wat the a to b labels are". Also: "we want consistent naming for
anyhting so have consistent rules"; "No verb for a leaving channel (Recommended)"; on a unique channel: "most seperate
ruled side channel shouldnt need addition differentiation". Read as: a distance only when the water has more than one
such part; the area (park, eco reserve, WMA) shows in the app subtitle for every part inside one, built by the same path
as the A-to-B labels. Server side: PR #312. App side: T1181. Old Kootenay: "Shorter: '... inside Creston Valley WMA'";
Thelwood: "yes name it but this is something we need to fix generally."; channels take the river's rules: "Yes, after the
park-rule fix (Recommended)" (T1149).

### The one-offs, "One by one, with the book's words (Recommended)"
- **O1 Little River:** "Row dates replace the spring closure (Recommended)". Build: both rules bind the whole river.
- **O2 Upper Chehalis River:** "close it and check pattern. we need to think about this because tributaries have a
  closure so in this case it needs to override." Build: closed; a lake-tributary closure overrides.
- **O3 Lost Lake near Whistler:** "Move it to the Whistler lake (Recommended)". Build: the electric-motor rule moves.
- **O4 Hatton Creek:** "Add fly-only to Hatton Creek (Recommended)". Build: fly only ALL YEAR, as the book prints it (no dates); his batch-1 answer: "it is all year".
- **O5 Gwillim, Muncho:** "Keep the zone limit (Recommended)". Build: none.
- **O6 McRae Creek:** "that is the real falls location". Build: none; the cut stays at 2.05 km; the book's "about 4 km" is on the Province list.
- **O7 Connor Lake's tributaries:** "it needs to apply to all tributaries of the lake need to make sure this is true for
  all items like this". Build: every "X Lake's tributaries" row binds ALL the lake's inflows; a province-wide sweep.
- **O8 Robb Lake:** "Keep the zone dates (Recommended)". Build: Robb Lake's "bull trout daily quota = 1 (any size)" holds
  Oct 16-Aug 14; Aug 15-Oct 15 the zone's release speaks (built 2026-12-22, T1179, RULINGS Z18; "Build: none" was wrong).
- **O9 Okanagan River Oxbows:** "Keep both exempt, list it for the Province (Recommended)". Build: none; on the Province list.
- **O12 Hay River basin:** "is this the basin alogn the alberta boarder on the right side of liard river watershed? im
  not sure here this should be added to gotchas I think and we will not add hay basin in for now. leave it stricter".
  Build: none (the true basin, all bull trout released); GOTCHAS and the Province list.
- **O13 Healy Lake outlet:** "yes to bleow the lake but make sure you use global extent for this not rule level".
  Build: the closure is cut below Healy Lake as a global extent on the water.
- **O14 Maka Creek:** "keep on both because they are same MU and everything make sure the gotcha is there for this". Build: none; GOTCHAS.
- **O15 Tamihi Creek:** "Our cut is the falls". The book prints two lines: "No Fishing downstream of the falls situated approximately 200 m upstream of Chilliwack River" and "No Fishing upstream of the falls situated approximately 200 m upstream of Chilliwack River, May 1-June 30". The data matches both lines (below the falls closed all year, 0.66 km; above it May 1-Jun 30, 13.1 km); only the distance differs (0.66 km, not "approximately 200 m"). So the ruling stands: no data change. Province list entry 9.
- **O16 Shuswap above Sugar Lake:** "it is a better more cautious reading to limit it so that it is not exempoting the
  whole river so exempt here". Confirmed (below): no data change.
- **O17 Nanaimo River:** "it is probably a format issue and is okay add to gotchas." Build: none (Oct 15 stays); GOTCHAS.

### P7b: Region 5 "other streams listed in the tables": the strictest reading (RULED, 16:00)
"i think the other streams listed means the entries with exemptions on a partt or open all year on whole or part etc. we
should be strict here so lets take the strictest reading add it to gotchas with explicit ask of what we are confuysed
about here (what is lifted items etc)". Build (T1177, option C of the P7b audit): the spring closure is lifted ONLY where
a row prints its own exemption or "open all year" (whole or part); rows with only gear or quota rules keep the closure.
Closes 330.9 km in spring before the lower Quesnel ruling below (Cariboo 143.7, Moffat 88.1, McKinley 38.5, Blue Lead 18.2, Little Horsefly 17.8, Mitchell
15.4, Canim 9.2). GOTCHAS entry and the Province question (BOOK-ERRORS entry 19) spell out what we are unsure of.

### O16 confirmed; the Oxbows label (16:00)
O16: "Yes, that is right": catch and release on the whole Shuswap River; the spring exemption only Mara Bridge-Sugar
Lake; no data change. Oxbows label: "Follow the rule, show me in the final table (Recommended)", i.e. the general label rule.

### Lake zones: build nothing now (16:10)
Zone leanings (verbatim, INPUTS not decisions): "i think a mix of cuts and overlays maybe? like cuts for the larger
divisions liek gullwing with full closure but overlays for smaller ones like the stream mouth closures. then we just need
to make the ui map for the card show this better and make it clear to users who open it from map or from a website
link"; year bar: "in recut but we should add a new line type for paretial closure where it can be half red half other
type maybe?"; off-day zones: "not drawn until getting close to regulation change then maybe it could have a. new color
indicating changing soon? im not sure."; Shuswap A: "i think a real cut but (same thing ...)". And: "i think all this
lake stuff we need to just leave it how it is now and really have a few agents look into a clean way to do this and plan
it out and figure out the best way so it isnt janky." So: nothing is built; a separate design chat researches and brings
proposals with pictures of options (T1180). Still OPEN: every zone pick.

### O10 Goat River and O11 Mine Lake: RULED (17:10)
- **O10:** first "add to gotchas and could it be boundaries? maybe it means between 2 confluences? we need to decide on best interpretation"; after the evidence: "between the 2 only with a gotcha added". Build (T1177): catch and release only on the main stem between Leadville Creek (km 33.1) and Cameron Creek (km 42.6); the rest of the main stem takes the regional quota. GOTCHAS and Province entry 11.
- **O11:** first "Show me the map first"; after the evidence: "keep on both add to gotchas because in the gazette mine lake is labelled main lake by fwa but mine lake is a alt name for that part of main lake". No data change; GOTCHAS entry.

### OPEN, not ruled
- **The lake-zones picks** (above). **Licence wording (FWID, WILD):** no answer recorded in this chat.
