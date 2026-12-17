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

## This release (T1606; cut as 1.1.0 by its feat commits, owner 2026-12-17: "No we can make next release 1.1.0")
### Scope (frozen by the owner 2026-12-16: "Fixes + your app items")
- Fixes: T1605 full test tier red (with T1414), T1604 uploads skip tile patches, **T1140 (HIGH)** a water's plain
  link says which part it opens, T1595 Android Remove, T1594 offline satellite pictures, T1598 0-byte fonts, T1593
  satellite outlines, T1525 + T1527 security alerts, T1261 Play's Android 15 warning, T1014 Play update file (owner),
  T883 + T1196 the data line.
- App items: T1576 app size, T1582 storage total, T733 Run timing, T1506 depth chart, T1445 smaller tiles, T1510
  small map, T1461, T1469, T1475, T1426, T1338, T1306, T1601, T1549 "Waiting for Wi-Fi" notice, T1607 web sheets on a
  wide screen, T1613 the fish sheets on desktop, and the leftovers T1100, T1380, T1125, T1365, T1465, T726.
- Added 2026-12-16 (owner: "anything we think is good in patch can go in"): T558 item 4, T1415, T1164, T1074, T1166;
  on the data build T1473, T1520, T1280, T1126.
- Added 2026-12-17 (owner: "Add this as ticket for 1.0.1"): T1629 the Facts map jumps on a tab switch.
- Added 2026-12-17 (owner: "Those three plus T1109"; this release is now 1.1.0, "No we can make next release 1.1.0"):
  T1206 gauge chart ranges, T1559 "Who says so" sheets, T1169 item 3, T1109 ask before a download on mobile data.
- Beside it, its own lane: T1493 the fast dev and release path (CI/CD).
- Also: T1611 (T1140's carried items), T1609, T1614 cloud sessions, T1628 the Shannon Lake link.

### What is left of 1.0.0 in production (T1603)
T1603 the owner's last production steps (Play Production after T1046, the App Store submission, store shot 12),
T1600 the one phone pass (every look left on the rc tickets), T1474 check the 17 waters, T1443 forest green look,
T1477 and T1478 (Search Console "Validate fix", owner), T1386 Mapbox usage warnings, T595 non-defect error reports.

### Store launch (runs beside; mostly waits on Google, Apple and the owner)
T1046 Play production access (applied 12-08) → T514, T1082. App Store: T1071 waits on T1072, T1421, T1567 (pictures),
T1122 and T1132 (privacy words), T739 (push proof, holds T996).
Deadlines: T1467, T1479 (above).

## Next release (proposed 2026-12-17; the owner sets the order)
Owner 2026-12-17: "the release after 1.1.0 will have the stocked lakes, and it will also have the new compression
format ... Since they both touch data, it's a good opportunity to do both together." One data build carries it all.
- Data, the owner's two: T200 stocked lakes (first), T1615 zstd tiles (after T1445's brotli in this release).
- Data, riding the same tiles build: T1119 boat launches and docks (a changed basemap makes phones re-download, so
  once with T1615, not twice).
- Data, the regulation correctness line (was "a 1.0.x patch after 1.0.1"), its first part: T1406 every Classified
  Water part drawn, T795 lakes read closed all year, T1248 Kinbasket tributaries, T1179 the August 2026 book (holds
  T1168, T1177's leftovers), T1191 naming model, T1612 one entry list for part names, and the nine audit findings
  (docs/research/regs-audit/SUMMARY.md): T1618, T1619, T1621, T1622, T1623, T1616, T1620, T1624, T1617.
- Web: T1153 the web offers the store app (after the store launch).
- Repo only, no app change (tooling): T1327 the credit-saving picks (A to F), T558 (the rest), T560, T603, T667,
  T1073, T1089, T1103, T1141, T1413, T1455, T1539, T1158, T1152, T178, T240 (with T404).

## Future work (no release; pulled in by the owner's word)
- Regulation correctness, the rest. Rules and places: T797, T840, T880, T885, T981, T1178, T1257, T1259, T1279, T1359,
  T1566, T1602 per-member facts.
- Map shapes and cuts: T678, T708, T1150, T1199, T1254, T1319 (with T1320), T1457, T1529 city streams, T1562 boundary
  side channel, T281 in-part lake areas, T55 sloughs (owner marks).
- Sources and checks: T1610 441 streams missing from the atlas, T593, T631, T633, T782, T827, T974, T1065, T1105,
  T1329, T1472, T1352 depth wedge, T1583 smaller rule data, T1442 obstacle details into the data.
- Features: T714 share spots, T234 notifications (holds T1110, T1124), T528 flood advisories, T1095 fish measurements,
  T1318 best-day prediction, T930 First Nations names, T1287 five-band Conditions colours, T890 word density, T1522
  sharper offline satellite, T1543 corridor gaps, T1180 lake zones, T1256 name candidates, T1169 signed data
  (security; item 3 is in this release).
- Kept, no date (owner 2026-12-15: "keep all"): T219 lake depth from scanned charts, T223 accounts, T389 reach links
  without `lines`, T447 artist icon, T635 fishways and hatcheries, T1129 give back to OpenStreetMap, T1143
  Contributors write-up, T1260 creek loops, T1452 "added streams" names, T1521 private rc copies, T1589 drop z12.
