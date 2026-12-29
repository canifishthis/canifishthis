# T2141 — Rainbow Alley reaches Smokehouse Island: split Nilkitkwa Lake there

Status: OPEN — planned; needs the Mac's atlas

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2141 | The south end of Nilkitkwa Lake, around Smokehouse Island, is Rainbow Alley (Babine River) with the river's rules | OPEN | — | build the split, prove it on the Mac's atlas |

Release: next release
Affects: both apps

Source: findings page `more-rainbow-alley` (2026-12-29). Dawson: "Maybe instead split it and add to rainbow Alley name variants and regs?"

The book, p.50: "That section of flowing water between Babine and Nilkitkwa lakes, known as "Rainbow Alley", is designated Babine River (see
map 2 page 51)". Map 2 draws it down to a line at the north side of Smokehouse Island (about 55.3395, -126.639). The Freshwater Atlas ends
the lake (`wbk:329026685`) 300 m further south, so that water gets lake limits: 5 trout for 1, kokanee and bull trout kept, barbed hooks.

## Plan
1. `added_lakes.geojson`: cut the lake's polygon on that line into two pieces, as Babine Lake (ids 24 and 25, T812). The north piece stays
   Nilkitkwa Lake; the south piece has no name of its own.
2. `pond_calls.json`: the south piece is the river (`call: "river"`, `gnis:17687`), so every rule of Babine River holds on it.
3. `name_variants.json`: "Rainbow Alley" covers the piece too (its `reach` measures end at the lake's old edge).
4. Every file that names `wbk:329026685` follows the north piece: the lake's own row, DFO places, the cuts at the lake's outlet and inlet.
   `babine_river.r3` (open all year) and fly fishing only reach the new end.
5. Tsezakwa Creek (`gnis:29241`) then enters Rainbow Alley and is open all year with it (T13).

## Checks on the Mac
A new atlas, then reach: only Nilkitkwa Lake, Babine River between the lakes, Tsezakwa Creek and its side creeks may change. Then a check
card with maps. The line is a reading of a sketch without a scale: it can be 50 m off.
