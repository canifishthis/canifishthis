# T2141 — Rainbow Alley reaches Smokehouse Island: split Nilkitkwa Lake there

Status: OPEN — built in the cloud; comes after 1.1.0; then the Mac's atlas, the maps and Dawson's yes on them

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2141 | The south end of Nilkitkwa Lake, around Smokehouse Island, is Rainbow Alley (Babine River) with the river's rules | OPEN | in its pull request | the Mac's checks below, a check card with maps |

Release: next release
Affects: both apps

Source: findings page `more-rainbow-alley` (2026-12-29). Dawson: "Maybe instead split it and add to rainbow Alley name variants and regs?"
When (2026-12-30): "Put rainbow alley in next release not 1.1 can be a follow up data only release or something.."

The book, p.50: "That section of flowing water between Babine and Nilkitkwa lakes, known as "Rainbow Alley", is designated Babine River (see
map 2 page 51)". Map 2 draws it down to a line at the north side of Smokehouse Island. The Freshwater Atlas ends the lake
(`wbk:329026685`) about 300 m further south, so that water gets lake rules. The line is drawn at 55.3398 N, just north of the island.
Map 2 is a sketch without a scale: the line can be 50 m off.

## Wrong today
- Too loose, in the last 300 m of water around the island: the region's lake limits, not its stream limits (trout, bull trout, kokanee), and
  the lake's gear (barbed hooks, a second line alone in a boat, set lines).
- Too strict: Tsezakwa Creek and its side creeks read closed January 1 to June 15. They enter Rainbow Alley, which is open all year, and
  the river's row says "Incl. Tribs".

## Built
1. `added_lakes.geojson` 36: Nilkitkwa Lake's outline without its south end (`outline_of`), so the lake keeps its id, name, rules, DFO
   places and depth chart. 37: the south end, 5.6 ha, with no name of its own.
2. `pond_calls.json`: pond `-37` is Babine River's (`gnis:17687`). The check now takes a drawn lake's key (minus its id).
3. `name_variants.json`: no new target. The piece takes the name as part of the river; naming the piece itself would stop the fold.
4. No rule, DFO place or cut needs a new id: "between Babine and Nilkitkwa lakes" now ends at the new line by itself.
5. `test_t2141_rainbow_alley.py` runs the real outlines and pond call through ingest, graph, registry, fold and reach.

## Checks on the Mac
- A new atlas on this branch. `added_lakes.ingest --check` is clean; `flowing` folds `lake:-37` into `gnis:17687`, nothing held.
- Water lines 4006367 (Babine River) and 4006308 (Tsezakwa Creek) are in `lake:-37`; 4006152 and creek line 360822913 stay in the lake.
- Reach: `babine_river.r3` and `nilkitkwa_lake.r4` hold the new piece; `babine_river.r1` is unchanged.
- The answers diff changes only the lake's south end, Babine River between the lakes, Tsezakwa Creek and its side creeks.
- A tap on the piece says Babine River and Rainbow Alley. The lake's own licences, DFO rows, gauges, stocking and
  depth chart are unchanged. The piece itself moves from Nilkitkwa Lake's DFO row to Babine River's.
- `lake:-37` carries Babine River's watershed code, not Tsezakwa Creek's.
- The "Nilkitkwa Lake" edge mark: only the lake's outlet is left to place it (9 km north). Look at it on the map.
- Pictures before and after, map and rules, for January 15 and August 1, for the check card.
