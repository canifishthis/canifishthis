# Roadmap: this release, the next release, and future work (T1599, T1606, T1614)

Owner 2026-12-15: "we want only the things we wll actually do ticketed ... we want to basically amke sure our roadmap
is clean". Owner 2026-12-17: "We only want the current version being worked on and the version after that defined in
the roadmap. Everything beyond that is future work." Each open ticket says which in its `Release:` line (this release,
next release, future) and where it shows in its `Affects:` line (tickets/README.md, T1614). No ticket names a version:
a release's number comes from its commits when it is cut. The ticket file stays the source of truth; `node
app/tools/ledger.mjs` lists them all in `docs/views/LEDGER.md`. Ideas: `IDEAS.md`. Owner asks with no ticket:
`OWNER-UNFILED.md`. A new ticket adds its id to one section here and sets its `Release:` line to match.

## Dates that do not move
- **2027-01-28** — T1467 Play's location permission declaration (in review with Google).
- **2027-02-15** — T1479 Google Play memory and DEX requirements are enforced.
- **2027-11-25** — the feeds worker's GitHub token expires (OWNER-UNFILED.md).

## This release (T1606; 1.1.0 by its feat commits, owner 2026-12-17: "No we can make next release 1.1.0")
Bigger since 2026-12-22. Owner: "I think we might make 1.1.0 a much bigger release and add everything into it even stocking?", then
his pick: "All fixes, stocking next"; on 2026-12-24 the stocked lakes came in after all ("Both in 1.1.0"). rc.1 does not become the final. What goes in, the cutoff and the steps: `T1606-files/plan-1-1-0.md`.
### Scope (frozen by the owner 2026-12-16: "Fixes + your app items")
- Fixes: T1594 offline satellite pictures, T1525 + T1527 security alerts, T1261 Play's Android 15 warning, T1014 Play
  update file (owner), T1196 the data line.
- App items: T1576 app size, T733 Run timing, T1506 depth chart, T1445 smaller tiles, T1461, T1469, T1426, T1601, and
  the leftovers T1380, T1125, T1365, T726.
- Added 2026-12-16 (owner: "anything we think is good in patch can go in"): T558 item 4, T1415, T1164, T1166;
  on the data build T1473, T1280, T1126.
- Added 2026-12-17 (owner: "Add this as ticket for 1.0.1"): T1629 the Facts map jumps on a tab switch.
- Added 2026-12-17 (owner: "Those three plus T1109"; this release is now 1.1.0, "No we can make next release 1.1.0"):
  T1206 gauge chart ranges, T1559 "Who says so" sheets, T1169 item 3, T1109 ask before a download on mobile data.
- Beside it, its own lane: T1493 the fast dev and release path (CI/CD).
- Also: T1611 (T1140's carried items), T1614 cloud sessions, T1628 the Shannon Lake link.

### Joined on 2026-12-22 (were the next release)
- The fixes of the bugs he confirmed: T1658 (the serious ones) and T1670 to T1717, T1730 to T1740, T1780 to T1782, as each merges.
- Data, in the one build:
  - T1179 the December 2026 book (PR 1135), and three late rulings: marshes are lakes, Robb Lake, Campbell River (PR 1141).
  - T1645 salmon closures printed only in DFO notices: the Yukon drainage and Silver Salmon River (PR 1132 first).
  - T1653 no set lines on six lakes in two regions (owner 2026-12-22: "Add as ticket for next release").
  - T1656 the Creston wildlife area's bass and perch rule stops at its edge, T1657 set lines on Nilkitkwa Lake (both ruled on before;
    added by the coordinating chat 2026-12-22, he can take them out).
  - T1659 48 river ponds answer as their river, T1660 the South Atnarko closed below Tenas Lake, T1661 closed-end warnings on
    Weaver Lake and Kootenay Lake (he answered all three; added by the coordinating chat 2026-12-22, he can take them out).
  - From his answers of 2026-12-22 on the findings page: T1662 "Morgan" and "Little Mitten" rules on the right lakes, T1663 one lake
    trout over 50 cm in Gwillim and Muncho, T1664 Seeley Creek stops at the lake, T1665 closures go on above the top lake (T1665
    waits if its list is not settled in time).
- Closures by other laws (owner 2026-12-22: "we want them in this release. same with municipal ones once we go through them"):
  drinking water areas (#1181), the five National Wildlife Areas (T1722), T981 the city rules he accepts.
- Also: T1073 update notice, T1413 small leftovers, T1642, T1643, T1651, T1652 the map says when its rules
  have ended (owner 2026-12-22: "All 3 items sounds good").
- Added 2026-12-24 (owner: "Both in 1.1.0"): T200 stocked lakes, with the depth charts in the app
  (T1910 on the Facts map, T1911 saved by region, T1912 where each lies). Neither needs a data build.
- Added 2026-12-24 (owner: "No we want it in 1.1.0"): T1923 "Also called Jones Lake", a water's other names. It rides the data build.
- Added 2026-12-25 (bug hunt round 85): T1986 lakes called by a stocking number show their real name. It rides the data build.
- Added 2026-12-23, from his answers on the findings page: T1830 users' report text out of the public repo, T1831 the saved
  Salmon Foundation pages out of the public repo. Repo only; neither holds the release.
- Added 2026-12-25, two bugs he confirmed on the findings page: T1924 two dead DFO links, and the empty Spots page's words.
- Added 2026-12-25, three more he confirmed: T1925 a tapped link, Share and a spot's days on a weak signal.
  T1926 problem reports: kept until they are sent.
  T1927 a visit of the morning keeps the flow of the morning.
  T1928 the website starts by itself again when a file is lost.
  T1929 a page that is still loading shows the swimming fish.
  T1980 on a slow line the website opens the rules it kept.
- Added 2026-12-25, three more he confirmed: T1981 search lists every water, a link to a creek with no name, the book's bar in the Glossary.
- Added 2026-12-25, three more he confirmed: T1982 the visit's page: "Today", Imperial and "Refresh".
- Added 2026-12-25, three more he confirmed: T1983 errors and the chosen day are said aloud, a long shared name scrolls.
- Added 2026-12-25, bug hunt round 85: T1985 the text for Google says first that a water is closed to most adults.
- Added 2026-12-25, bug hunt round 87: T1987 the website can be built again: a very long list has a page per letter.
- Added 2026-12-25, bug hunt round 87: T1988 the text for Google says that some parts are closed, and who may open a park's water.
- Added 2026-12-25, bug hunt round 86: T1989 a saved spot uses no flow it does not know, plain words, buttons that fit very big text.
- Added 2026-12-25, bug hunt round 96: T2030 a saved spot opened with no signal says how old its flow really is.
- Added 2026-12-25, bug hunt round 97: T2031 on a tablet or a computer, a water picked in search is not under the list.
- Added 2026-12-25, bug hunt round 101: T2032 "Best" marks only a day that is really better.
- Added 2026-12-26, bug hunt round 107: T2034 a page the browser translated shows the new rule, not the old one.
- Added 2026-12-26, bug hunt rounds 108 to 111: T2035 a closed day at a saved spot says Closed and is never the best day.
- Added 2026-12-26, bug hunt round 111: T2036 a visit's weather: only rain is rain, and the box and the table agree.
- Added 2026-12-26, bug hunt round 111: T2037 a visit at night shows a moon, not a sun.
- Added 2026-12-26, bug hunt rounds 108 and 109: T2038 a rough place says so when a spot is added; T2060 website words for a blocked location, marks for today.
- Added 2026-12-26, bug hunt round 114: T2061 a late translation never covers the new rule or price.
- Added 2026-12-26, bug hunt round 109: T2039 a spot being written is kept when "Open Settings" ends the app.
- Added 2026-12-26, bug hunt round 115: T2062 on a phone held sideways a river picked in search is drawn beside the list.
- Added 2026-12-26, bug hunt round 116: T2063 Back in search stops a lake that is still being looked up.
- Added 2026-12-28, the last confirmed bugs: T2080 a gauge's share picture, T2081 a copied page keeps the day, the access line and the limits.
- Added 2026-12-28, the bug hunt on rc.2 (owner: "all can go in"): T2082 storm forecast, T2083 and T2084 DFO, T2085 ice, T2086 to T2088 saved spots,
  T2089 alerts, T2090 links, T2091 offline start, T2092 picked day, T2093 next book, T2094 old charts, T2095 old in-season changes, T2096 a missing water; T2106 to T2110
  the six small ones the owner said yes to that night (the sixth is in T2082).
- Added 2026-12-28, the owner's picks from the UI audit of rc.2 (owner: "please any ui chanegs we make"): T2097 to T2099 saved spots,
  T2100 search, T2101 Rules page, T2102 calendar, tour and More, T2103 Conditions, T2104 Stocked and Depth maps, T2105 computer and tablet.
  T2120 small map and phone fixes, T2121 five small repairs on the Spots pages.
- Added 2026-12-29, the audit's cards of small fixes (owner: "Yes, all"): T2122 the map, search and two website problems.
  T2123 tiny fixes on the Rules page, in More, in Conditions and Facts.
- Added 2026-12-29, for rc 4 (owner: "Rc4 is good"): T2143 nearby gauges for many more streams, if its test on the Mac is good enough;
  T2144 the UI audit's approved small fixes and three looks (owner: "Want UI fixes in rc4").
- Added 2026-12-29, for rc 4 (owner: "make sure in rc4 that we have the colors for temperature in conditions too"): T2151 rivers in their water temperature.
- Added 2026-12-29, for rc 4 (owner: "slow tab switching with map colours"): T2149 the phone's map keeps its colours between tabs.
- Added 2026-12-25, bug hunt round 106: T2033 large text on the Spots pages, nothing is pushed off or cut.
- Added 2026-12-30, for rc 4 (owner: "Fix both in rc 4"): T2154 the Depth and Stocked maps on Facts open without a wait.
- Added 2026-12-30, for rc 4 (owner: "for rc4 when saving satellite it should be able to do the entire river"): T2158 satellite of a whole river.
- Added 2026-12-30 (owner: "Yes you can fix it"): T2155 the "Save visit" bar above the iPhone keyboard after a new spot is saved.

### What is left of 1.0.0 in production (T1603)
T1603 the owner's last production steps (Play Production after T1046, the App Store submission, store shot 12),
T1600 the one phone pass (every look left on the rc tickets), T1474 check the 17 waters, T1443 forest green look,
T1477 and T1478 (Search Console "Validate fix", owner), T1386 Mapbox usage warnings, T595 non-defect error reports.

### Store launch (runs beside; mostly waits on Google, Apple and the owner)
T1046 Play production access (applied 12-08) → T514, T1082. App Store (1.0.0 submitted, T1603): T1421, T1567 (pictures),
T1122 and T1132 (privacy words), T739 (push proof, holds T996).
Deadlines: T1467, T1479 (above).

## Next release (1.2.0: the audits)
Owner 2026-12-21, on the audits: "The regulation fixes need me to go through them because a lot of them might not be real errors I
need to look to see." So no audit finding is built before he has gone through it. A second data build carries this release.
- The nine audits, after he has gone through the findings (docs/research/regs-audit/SUMMARY.md): T1618, T1619, T1621,
  T1622, T1623, T1616, T1620, T1624, T1617.
- Riding the same data build (Claude's proposal): T1406 every Classified Water part drawn, T795 the reserve check, T1248
  Kinbasket tributaries, T1191 naming model; and one basemap change, not two: T1119 boat launches, T1615 zstd basemap.
- T1153 the web offers the store app (a new feature; needs both store apps public).
- Rules and places: T880 a DFO exception without "and tributaries" (PR 1490), T1105 the sheet of a closure that a water's own rule replaces
  (PR 1496), T1782 creeks behind a lake (PR 1497; not covered by it: nameless creeks with no flow line in the data, and two creeks through
  Allenby Lake and Garrison Lakes), T1178 the Nation River, T1721 drinking-water areas cut at their line, T1645 DFO's notices read every day.
- Map and app: T1796 named places on rivers, T2145 the UI audit's ideas that need pictures first,
  T1838 the rest of the spots and help fixes (PR 1488), T1795 the last two jobs of the Shell split.
- Leftovers of 1.1.0, none started before the owner has gone through them (2026-12-29): T1082 star-rating prompt, T1132 performance monitor,
  T1169 signed data (its item 3 is in 1.1.0), T1525 major library updates, T1261 Android 15 warning, T1611 side channels, T1164 distance words, T1576 app size (measure
  again), T1601 (its code is in use: close it?), T1479 Play's memory check (due 2027-02-15), T726 iPhone large text and VoiceOver, T1413 tiny ones.
- Tools: T1714 and T1715 (PR 1209), T1493 website-only deploys (once 1.1.0 is live and one staging website deploy from GitHub has worked).
- Web: T1152 the site says what the app is today (the owner reads the words first). Phone: T1543 small gaps in saved satellite
  areas (a proposal).
- Tooling: T1327 the credit-saving picks (A to F), T560, T603, T667, T1089, T1141, T1455, T1539, T1158, T178, T240 (with T404).
- T1984 add a new spot by the name of a water near it (owner 2026-12-25: "Yes, after 1.1.0"; pictures first).
- T2142 check every stocked lake match and every name variant (owner 2026-12-29: "We want to do this after 1.1.0 is out").
- Added 2026-12-30 (owner: "Fix it after 1.1.0"): T2160 the satellite limit counts the save that is being replaced.
- T2172 insect hatches on the Facts page (owner 2027-01-01, "B: small year chart").

## Future work (no release; pulled in by the owner's word)
- Regulation correctness, the rest. Rules and places: T797, T840, T885, T1257, T1259, T1279, T1359,
  T1566, T1602 per-member facts.
- Map shapes and cuts: T678, T708, T1150, T1199, T1254, T1319 (with T1320), T1457, T1529 city streams, T1562 boundary
  side channel, T281 in-part lake areas, T55 sloughs (owner marks).
- Sources and checks: T1610 441 streams missing from the atlas, T593, T631, T633, T782, T827, T974, T1065,
  T1329, T1472, T1352 depth wedge, T1583 smaller rule data, T1442 obstacle details into the data.
- Places audit, check again before any fix (owner 2026-12-22): T1646 closed rec sites, T1649 side-creek falls on main rivers. T1654 falls,
  dams and fish fences our map is missing.
- Features: T714 share spots, T234 notifications (holds T1110, T1124), T528 flood advisories, T1095 fish measurements,
  T1318 best-day prediction, T1804 the evidence behind each split, T930 First Nations names, T1287 five-band Conditions colours, T890 word density, T1522
  sharper offline satellite, T1180 lake zones, T1256 name candidates.
- Kept, no date (owner 2026-12-15: "keep all"): T219 lake depth from scanned charts, T223 accounts, T389 reach links
  without `lines`, T447 artist icon, T635 fishways and hatcheries, T1129 give back to OpenStreetMap, T1143
  Contributors write-up, T1260 creek loops, T1452 "added streams" names, T1521 private rc copies, T1589 drop z12.
