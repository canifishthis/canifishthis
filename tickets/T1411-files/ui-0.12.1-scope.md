# 0.12.1 UI scope (frozen 2026-12-10, owner)

Owner 12-11 order: "ui can just focus on getting all proposals needed first then in a big sweep it can implement them
then we can do a test internal release for me to look at with the new sped up release for internal? that way it will
test that too for testing."

Scope freeze, owner 2026-12-10 (question dialog): **"D: A plus coordinates"**: every on-screen ticket marked 0.12.1
plus T1482. Out of this chat: T1443 and T1469 (need a tile rebuild); not on-screen work (T733, T1376, T1461, T1474,
T1477, T1478, T1516, T1518) stays with its own lane.

## Needs a pick (AGENTS 34d: 2-4 options built in the app, web and phone Mapbox)
- Rules page: T1494 head, T1496 salmon Sources sheet, T1512 closure authority words, T1513 in-season notice, T1514
  season block head.
- Map credits and key: T1497 and T1504 credits row and web map look, T1498 key words and button, T1483 / T1488 the
  expand button.
- Water and Facts: T1489 land tags, T1507 Facts layout, T1508 dam words, T1510 one small-map part.
- Charts and colours: T1509 forecast models, T1511 gauge chart, T1515 High / Very high in dark, T1517 rank said twice.
- Satellite saving (phone): T1502 save block, T1503 how much is left, T1505 sharper saved satellite.
- T1476 spot best-day card; T1482 search and add a spot by coordinates.

## Plain fixes (no pick)
T1481 (the walk), T1484, T1485, T1486, T1487, T1491, T1495, T1499, T1471, T1500, T1501 (owner spec 12-09), T1506.

## Then
Owner 2026-12-10: "this chat should only build the proposals. then the implementation of chosen proposals will be a
new chat". So this chat ends when every pick is in; a new chat builds them in one sweep of 3-4 disjoint lanes, then one internal rc (`make rc`) on the T1493 step 13 data
build. Prod is the owner's. Chat restart page: `release-0.12.1-ui.md` on the `notes` branch.
