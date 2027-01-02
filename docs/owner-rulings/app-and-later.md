# Owner rulings: app looks, closures, season questions

Part of [the owner's standing rulings](../OWNER-RULINGS.md): his words, verbatim. Moved from that page unchanged,
so "above" may mean an earlier page: names-and-tributaries, audit-batch-2, audit-batch-3, return-batches, in that order.

## Answers since 2026-12-14

### The Facts map (T1570, T1571, 2026-12-14)
- **Look:** "A: grey others (Recommended)": on a water's Facts map the other waters are grey, as on the Conditions and Map tabs
  (not the browse map's rule colours). A lake keeps its depth chart (tint and lines) always on; a stream shows its reach
  line, its key words and the "Along the river" numbers. The month-by-month Runs colouring is not in the card.
- **Key place:** "Under the name (Recommended)": the Key stands under the water's name box, top left, its card opening
  downward. The browse map's floating "Map key" near the bottom (T367, T1202) is unchanged for the big map: the Facts map
  is a small map in a page with no search or day row, so its top holds the name and Layers.

### The Conditions chart read-out and the pinned head (T1568, 2026-12-14)
- **"A: read-out own row (Rec.)":** the read-out has its own 2-line row above the chart, value first, then the date; the zoom
  buttons stay in the plot corner. The pinned head of a water's Conditions view is back, tabs and name only: the parts line
  and the access chip scroll with the page. This SUPERSEDES T1358's pinned tags on that one point (the chip row is no longer
  pinned on Conditions; Rules still pins its own). He was told it reverses T1358.

### Gear on a lake in two regions (answers audit, 2026-12-22)
- Asked: "on a lake that crosses a region line, does the stricter region also win for gear, such as set lines?" Owner:
  "Yes for lakes crosses boundaries the stricter wins" (RULINGS Z4c). T1653.

### Drinking water areas and National Wildlife Areas (findings page and chat, 2026-12-22)
- Close the waters in the Metro Vancouver and Greater Victoria drinking water areas by their bylaws: yes. "No we just need to add
  the rule to the waterbodies too on top of access". Every closure keeps where we found it: "Make sure proper source is there",
  "Make sure we source the place we found closures too also we aren't doing other municipal closures yet?" (RULINGS Z19, T1720).
  The words on the page: "A: name who closed it, quote it", as for Lost Lagoon.
- Add the five National Wildlife Areas and their fishing rules: yes, if we do not have them. "Are these national parks? We have
  those already? If not we can add" They are not national parks and the app has none of them (T1722).
  When: "we want them in this release. same with municipal ones once we go through them" (RULINGS Z20).

### Fish and season questions, taps on the findings page (2026-12-22)
- **Lake trout in Gwillim and Muncho** (goes with O5): "Only one over 50 cm". T1663.
- **Seeley Creek:** "Stop at the lake". T1664.
- **A closure "upstream of X" that covers tributaries, and the lake at the river's top:** "Yes, closed too". T1665. 2026-12-28, shown every river it moves (the creeks above Cowichan, Great Central,
  Chilko and Jacobs lakes): "the rules above creeks sound okay too we want it to be consistent rulign and this is the right move i think. lakes
  shouldnt block tributaries". So it holds for every row of the book, bait bans and licences too.
- **The Creston wildlife area cut at its line (T1656):** 2026-12-28, shown Goat River and Corn Creek before and after: "creston pictures look good."
- **"Morgan" Lake near Pat Lake:** "Yes, move them". **"Little Mitten" Lake, to the 8.2 ha lake:** "Yes, move them", note "Double
  check it but sure" (checked, it holds). T1662.
- **The 42 river ponds he marked "stream":** "Yes, build them". T1659.

### River temperatures, his pick from pictures (2026-12-29)
- "make sure in rc4 that we have the colors for temperature in conditions too. (Only temperate for that river) Shows up as line colors", "other
  streams should be grey". The colours: "C: 6 steps, weather map colours" (under 5, 5 to 10, 10 to 15, 15 to 18, 18 to 20, 20 °C and over). T2151.

### Search's wait and a tap's start (2026-12-31)
- Search asks 0.1 s after the last letter, no longer 0.2 (the pick "Yes, in 1.1.0"). `SEARCH_DEBOUNCE_MS`.
- On the phone map a water starts opening the moment the finger lifts (the pick "Yes, in 1.1.0"). T716, PR 1575.
- Search's list is not made ahead of time in 1.1.0: that held up the salmon closures' colours on a slow phone (the pick "Smaller version in 1.1.0").
  PR 1575.
- PR 1575 goes into one more 1.1.0 build after rc 5 ("Yes they will go into 1.1", 2027-01-01), told that one tap of ten on the slowed
  phone took 4.38 s (limit 4.3), that the first search is up to a second slower, and that no iPhone has tried it.

## Known, not new (the audit's finds he had already ruled on)
- A lake divided into closure areas is deferred (his lake splits); the lake page already says "Open, except some parts".
- Waters whose rules bind nowhere (Squirrel Lake 6-1, Frog, Redfern) are the known unfound waters.
