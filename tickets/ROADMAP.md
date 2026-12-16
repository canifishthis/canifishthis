# Roadmap: every open ticket, in the order we will do it (T1599, 2026-12-15)

Owner 2026-12-15: "we want only the things we wll actually do ticketed ... we want to basically amke sure our roadmap
is clean". This page puts each open ticket in one stage. The ticket file stays the source of truth (status, work,
owner lines); `node app/tools/ledger.mjs` lists them all in `docs/views/LEDGER.md`. Ideas that are not tickets:
`IDEAS.md`. Owner asks with no ticket: `OWNER-UNFILED.md`. A new ticket adds its id to one stage here.

## Dates that do not move
- **2027-01-28** — T1467 Play's location permission declaration (in review with Google).
- **2027-02-15** — T1479 Google Play memory and DEX requirements are enforced.
- **2027-11-25** — the feeds worker's GitHub token expires (OWNER-UNFILED.md).

## 1. Finish 0.12.0 (rc.6, then production)
T1411 (the release plan), T1414 (tests before the cut), T1600 (the one phone pass: every look left on the rc tickets).
Shipped in rc.6 (2026-12-15), owner checks or the data carry left: T1474 region-line waters (check the 17 waters),
T1443 forest green layer, T883 "How this was decided", T1196 mergeNav ends, T1073 update notice, T1549 download
window (owner question open).

## 2. Right after production (mostly the owner's steps)
T1477 home page canonical, T1478 robots and noindex on data hosts, T1518 feeds worker to production, T1014 Play
update file on the production bucket, T1386 Mapbox usage warnings, T595 non-defect error reports.

## 3. 0.12.1, the patch (owner's order of 2026-12-09, plus 2026-12-15)
1. T1327 — pick the credit-saving steps (A to F) before the patch starts.
2. T1493 — the fast dev and release path (CI/CD) first.
3. The data build (T1410 folded in).
4. **T1140 (HIGH)** — a water's plain link says which part it opens (the Squamish reads "Closed"); pictures first.
5. Speed and size: T733 Run timing tab, T1506 depth chart, T1445 smaller tiles, T1594 offline satellite pictures,
   T1576 app size and T1582 storage total (owner 2026-12-14: after 0.12.0), T1593 satellite outlines, T1598 0-byte fonts.
6. App fixes: T1338, T1426, T1461, T1469, T1475, T1510, T1595, T1306, T1601 dead Change code, and the small
   leftovers T1100, T1380, T1125, T1365, T1465, T726.
7. Tooling and security: T558, T560, T603, T667, T1074, T1089, T1103, T1141, T1164, T1166, T1261, T1413, T1415,
   T1455, T1525, T1527, T1539, T1158, T1152, T178, T240 (with T404).
UI scope frozen 2026-12-10: `T1411-files/ui-0.12.1-scope.md`.

## 4. The regulation correctness release (data, after 0.12.1)
What an angler reads. Model: Opus (AGENTS; memory "subagent models").
- First: T1406 every Classified Water part drawn, T795 lakes read closed all year, T1280 "No document listed",
  T1248 Kinbasket tributaries, T1179 the August 2026 book (holds T1168, T1177's leftovers), T1191 naming model.
- Rules and places: T797, T840, T880, T885, T981, T1126, T1178, T1257, T1259, T1279, T1359, T1473, T1520, T1566,
  T1602 per-member facts.
- Map shapes and cuts: T678, T708, T1150, T1199, T1254, T1319 (with T1320), T1457, T1529 city streams, T1562
  boundary side channel, T281 in-part lake areas, T55 sloughs (owner marks).
- Sources and checks: T593, T631, T633, T782, T827, T974, T1065, T1105, T1329, T1472, T1352 depth wedge, T1583
  smaller rule data, T1442 obstacle details into the data.

## 5. Store launch (runs beside 3 and 4; mostly waits on Google, Apple and the owner)
T1046 Play production access (applied 12-08) → T514, T1082. App Store: T1071 waits on T1072, T1421, T1567 (pictures),
T1122 and T1132 (privacy words), T739 (push proof, holds T996). Then T1153 (the web offers the store app).
Deadlines: T1467, T1479 (above).

## 6. New features, after the store launch (order to be set by the owner)
T200 stocked lakes (owner: next, first), T714 share spots, T234 notifications (holds T1110, T1124), T528 flood
advisories, T1109 ask before a mobile-data download, T1206 chart time ranges, T1095 fish measurements, T1119 boat
launches, T1318 best-day prediction, T930 First Nations names, T1287 five-band Conditions colours, T1559 "Who says
so" sheets, T890 word density, T1522 sharper offline satellite, T1543 corridor gaps, T1180 lake zones, T1256 name
candidates, T1169 signed data (security).

## 7. Kept, no date (owner 2026-12-15: "keep all"; parked until he pulls one)
T219 lake depth from scanned charts, T223 accounts, T389 reach links without `lines`, T447 artist icon, T635
fishways and hatcheries, T1129 give back to OpenStreetMap, T1143 Contributors write-up, T1260 creek loops, T1452
"added streams" names, T1521 private rc copies, T1589 drop z12.
