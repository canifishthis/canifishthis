# T1600 — 1.0.1 phone pass: one checklist of every look left on the rc tickets

Status: OPEN — owner: one phone pass on the 1.0.1 build (see ## Owner); was the 0.12.0 pass, moved 2026-12-17

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1600 | 1.0.1 phone pass: one checklist of every look left on the rc tickets | OPEN | — | owner: one phone pass on the 1.0.1 build through the checklist; a failed line becomes a new ticket |

Source: T1599 ticket clean-up 2026-12-15. The owner's answer, verbatim: "One checklist (Rec.)" (2026-12-15). The question
was: 42 tickets are built and in the 0.12.0 rcs, only his look is left. Result: all of them close now; their look lines
are the checklist below (as T1373 did for 0.11.0); a failed line becomes a new ticket. T1373's unticked 0.11.0 lines
are carried in here, and T1373 closes.
2026-12-17 (ticket sweep, owner: "All as proposed"): 1.0.0 is in production and this pass is still open, so it becomes
the 1.0.1 pass. Every line carries over; lines 69-74 are the looks of tickets closed or set to review that day.

## Owner

- [x] 2026-12-15 — one phone pass on 0.12.0 through the checklist below; say which lines fail. → "All as proposed"
  (2026-12-17, ticket sweep): moved to the 1.0.1 build, the line below.
- [ ] 2026-12-17 — one phone pass on 1.0.1 through the checklist below; say which lines fail.

## How to read this
- Each line: what to open, what should read right, (the ticket the line came from). Pixel = Android phone.
- Test both light and dark, and normal and largest text, where a line says so.
- A line that fails becomes a new ticket. A line that passes needs no word.
- "Waits for its build" lines belong to work not yet in a release build; do them on the first build that carries it.

## Checklist

### Map (every map: water Map tab, Facts, Conditions, Rules)
1. A water's Map tab, normal screen and a short screen: the map is not a thin strip. There is no whole-water button.
   The place ("From A to B") shows under the name. The panel keeps one height while you step along the water. (T1483)
2. Same tab: tap "Flows into X". A sheet asks "Go to X?" before you move. On iPhone the tag is whole at the map edge
   and does not sit on the scale bar. (T1483, T1484)
3. Map credits and the Mapbox logo, at normal and largest text: small, tight in the corner, above the cards, and they do
   not cover the map. (T1488, T1497, T1504, T1532)
4. Credits row and the square "i": the "i" folds the credits and opens them again. On the web map the credits line looks
   like the phone's and may collapse. (T1497, T1504)
5. Every map tab (Map, Facts, Conditions, Rules), light and dark: the key and the layer switch sit in the same place,
   along an edge, never floating. Key words are inside the box, not over the switch or the tab bar. (T1498, T1534)
6. Key info button: it works on Facts and on Conditions. (T1533)
7. Runs key: the "Passing through" swatch is dashed like the line on the map. (T1553)
8. Layers > Corridors on both Mapbox phones: dots, outlines, satellite show only in this layer. (T1501)
9. Corridors and Satellite, phone, zoom 14 to 16, light and dark: the same streams on both; the Corridors key uses the
   satellite colours. (T1548)
10. Layers > Pick on the map: tap a named stream, then an unnamed stream. The save window opens at once for both. (T1545)
11. A saved spot and a Parking mark on the map: full size, glyph not cut; also on a Pixel with another screen density
    and on iPhone. (T1471)
12. Tap a saved spot's dot on the map: its page opens. (T1427)
13. Thunderbird Creek (Squamish): one line only. The other piece reads Newport Creek. (T1437)
14. A launch next to private land, on the Info or Facts map: the grey "may be private" mark and its key line. (T1354)
15. Old 0.11.0 checks: Chehalis River, lowest part, Map tab: both end labels are whole on open, no pan or zoom needed.
    (T1305) A run-timing or slow-line notice up: it floats under search, the map does not resize. (T1314)

### Water page and its tabs
16. Swipe left and right on a water page: the tabs change. It does not fight the map's pan or the edge-back gesture. (T1427)
17. Water page head at largest text: the land tags fold into one tag. The tags use the map's colours (Indigenous brown,
    private taupe, no access red, permit purple), tint plus bar. (T1489)
18. A river's Facts tab: the map is pinned at the top, no expand button, no "About this water" links. Same for a lake. (T1507)
19. Facts key on a river and on a lake: words, not only coloured lines; the key sits on the map; marks are bigger; river
    items are named on the map. (T1491, T1536)
20. A lake's fish runs: a line says dams are not counted, and the "Where this comes from" fold opens. (T1508)
21. Search for a name many waters share ("Moose Lake"): each row reads "Lake · region · near town · MU". (T1425)
22. Facts on a stream and on a lake: tiles, fish list, the runs month grid opens its lanes, the map held to the water. (T1332)
23. Info on a charted lake: the map is pinned and the page scrolls under it. A lake with no chart has no map. A lake has
    no Highest / Lowest buttons; a river still has them. (T1297, T1347)
24. Depth on Drewry or Trout Lake: bands from zoom 8. Albert Head Lagoon shows the shallow-lake key line. (T1296)
25. At the largest text, Info > Depth then Runs: the picker does not move. (T1301, optional)

### Conditions
26. The forecast chart: each model line has its own colour and dash; the key tells CLEVER and COFFEE apart. (T1509)
27. The gauge chart: the hint, the 72 h chip and the range key words read whole, nothing cut off. (T1511)
28. Dark mode: "High" and "Very high" flow colours look different. (T1515)
29. Drag the bar to a forecast day: the value reads whole on its own row, not under the zoom buttons. (T1568)
30. The "Too few gauges" row lines up with its Now box. (T1499)
31. At largest text: the gauge's name does not break in the middle of a word (T1487); the tour card's step count is
    whole, not "..". (T1486)
32. On a canifishthis.ca gauge page, tap "Open ... in the web app": the Conditions card shows that gauge. A level-only
    gauge opens on Level. (T1516)
33. The first real flow alert reads in the new words ("Now ... That is higher than on N of 10 days ..."). It cannot be
    forced; look when one comes. (T1575)
34. The forecast row says "Tap a day". (T1311)
35. Flow and Level: level gauges carry the ring, flow-only gauges none, and the key explains the ring. (T1313)

### Rules
36. The Rules page head: name, day, sun times, part and tabs on one line; no small group headers. (T1494)
37. Scroll a water's Rules page: the whole stuck header (back row, name, tabs, chips) wears the tint. The park chip on
    Chilliwack Lake has the map's park colour. (T1554)
38. The place chips: the expand chevron sits at the end of the chip row, not on a line of its own. (T1558)
39. The Salmon / Game fish switch on the Rules map shows a spinner while the map loads; it reads "Game fish" / "Salmon". (T1495, T1323)
40. A salmon's Sources sheet: only what the rule needs, no repeated text. (T1496)
41. Lost Lagoon: the closure says the Vancouver Park Board closed it, not the Synopsis. A closed water's card has no
    "see the rules from there" link. (T1512, T1344)
42. An in-season notice is one box that opens and closes. A season block with a long name keeps one clean head. (T1513, T1514)
43. "How to tell hatchery" sits next to the boxed "Hatchery only". (T1552)

### Spots and Parking (phone only)
44. A spot's Directions or Parking: the phone's own list of map apps opens; the app you pick opens at the spot. Use a
    phone with two map apps, on Android and iPhone. (T1423)
45. An old spot after the upgrade: the spot page and visit pages, forecast first, nothing lost, old notes now in About. (T1317)
46. Spots > Add: its own steps; try location refused, While Using and offline; coordinates in both formats; "Skip: spot only". (T1315)
47. Spots: make a folder, move a spot by long press, rename and delete the folder; it survives an app restart. (T1334)
48. A saved spot > the three dots > Report a problem: the form carries the spot, no coordinates. Visits are newest first. (T1197)
49. Spot "best day" card and the day pane: look modern and tidy, on Pixel and iPhone. (T1476)
50. The Estimate card shows Rank, Sure and From rows; the rank is said once. (T1517)
51. Search and Add a spot with a pasted Google Maps link, an Apple Maps copy and a geo: link: each finds the point. (T1482)
52. Share a spot, then tap the link on a phone with the app: it opens the app and asks "Add this spot to your spots?".
    On a phone without the app it opens the read-only web page. Try iPhone too. (T1572)

### Offline and Download
53. Satellite place on the Map tab: a download button on the map, a row in Layers; the block keeps one shape. (T1502)
54. The bar and the km left, in the satellite place, the Space card and Offline maps: they say how much can still be saved. (T1503)
55. The save window, Close-up and Standard: it says what is sharper; the Space card agrees. (T1505)
56. Tap Download: the window stays and shows a bar; the bell lists the running download, then Saved; the map works in
    airplane mode after. Airplane mode mid-download says "The download stopped". (T1549)
57. A patch update on both phones (rc.2 data to rc.3 data or later): only the changed tiles download, and the map
    still draws right after. Tiles are keyed. (T1446, T1447)
58. With a data update staged, tap Apply now (and leave and come back): the app restarts onto it, the open water comes
    back, More > Data names the release. (T1330)

### More and Help
59. More: the "Refresh data" line wraps and does not run to the screen's right edge, at normal and largest text. (T1485)
60. Help: the section names match today's screens, one Key-button line on top, a plain zoom line. On the web, the
    refresh-button section is named "The refresh button (on More)". (T1292)
61. On the web (a browser): clear this site's data under an open tab. The page says its data was cleared and keeps working. (T1092)

### iPhone only (pictures not taken yet)
62. The tab swipe and the saved-spot dot tap (T1427); the "Flows into" tag (T1484); the Facts key words (T1491);
    Pick on the map (T1545); a tapped spot link (T1572); the best-day card (T1476); the Parking map list (T1423).

### Waits for its build (do these on the first build that carries them)
63. Waters on a region line: 17 waters in the T1474 list (Rainbow, Cheslatta, West Road, Liard, Contact, Wolverine,
    Spuzzum and others) read the right rules, most now open. (T1474)
64. Offline maps: "Storage used" matches Android's User data, with a "Map cache and other data" row. After a real save
    and then remove, the numbers go back. Check sizes on a Pixel. (T1576, T1582)
65. The forest at low zoom: no jagged edges; the basemap is about 89.7 MB. (T1443)
66. Satellite save on the 46 streams that threw before: the save window opens for each. (T1593)
67. A fresh install: the map draws its labels (names of rivers and lakes). (T1598)
68. A water with a joined span and a "decided" name: names read right after the data build. (T883)

### Added 2026-12-17 (ticket sweep)
69. Open `?regs=<water>&part=1` on the phone and on the web: it lands on part 1's Rules page. (T1609)
70. More, phone and web: the web shows no offline-map, notification or update rows; the phone no low-bandwidth row. (T1306)
71. A gauge's small map, the Facts map and a map card: a bigger "you are here", no +/- buttons, the credits chip. (T1510)
72. A regs start link to a section low on a long page with pictures: it lands there and stays put once the page has
    loaded (a 1.5 s hold; say if it feels slow). (T1461)
73. Zoom in on part of a big lake (Williston, Babine, Kootenay): its name still shows. (T1469)
74. A water closed part of the year by one book rule (Black Creek, Buckley Creek): one headline line, "Closed to all
    fishing until …, salmon included", and both calendars. (T1126)
