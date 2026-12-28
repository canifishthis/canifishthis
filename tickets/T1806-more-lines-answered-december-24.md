# T1806 — More answers on lines and oxbows, December 24

Status: IN PROGRESS — built 2026-12-24, waits for the data build and the Mac test.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1806 | More answers on lines and oxbows, December 24 | IN PROGRESS | fix(T1806) | the data build and the Mac test |

Release: this release
Affects: data

## Owner
- [x] 2026-12-24 — findings page: q-closures-nass-signs "yes", "Yes, move it"; q-closures-skeena-babine "yes", "Yes, move it"; q-closures-littlecampbell
  "yes", "Yes, move it".
- [x] 2026-12-24 — q-closures-skeena-gate: "both", which is "Move both lines", with "The licence for classified water is then also needed on this 1.5 km,
  from July 1 to September 30."
- [x] 2026-12-24 — q-closures-oliver: "yes", "Yes, use the rules of the river". His note: "Can you audit all oxbows?" (the audit is done outside this ticket).
- [x] 2026-12-24 — third round: q-closures-kasiks, -quinsam, -yakoun and -nass-tide: "yes", "Yes, move it". q-closures-wahpeeto: "both", "Close below both
  falls". q-closures-oxbows-more: "all", "Do all of it", with "The three streams and the ditch close from April 1 to June 30. The 9 good loops go in, with
  the rules of the oxbows."
- [x] 2026-12-24 — q-closures-tide-five: "b", "Only the Nass and Chambers Creek", with "The other four stay where you put them." His note: "You should hunt
  harder for the tide line you might have them wrong". So Campbell, San Juan, Sooke, Toquaht and the seven small creeks did not move.
- [x] 2026-12-24 — fourth round: q-closures-parkrill "yes", "Yes, take the creek off". q-closures-ox31 "yes", "Yes, take it off". q-closures-ox22-32 "yes",
  "Yes, take both off". q-closures-southlagoon "yes": the lagoon has had Vaseux Lake's rules on this branch since T1800.
- [x] 2026-12-24 — fifth round: q-closures-nitinat-tide "b", "Move the tide line up to the bend", with "Can we hunt more for the pool".
  q-closures-sanjuan-side "a", "Yes, make it river water", with "Could we look for Gordon rive too? This needs more work I think we could find the real
  tidal boundary". q-closures-campbell-both "c", "Leave it as it is", with "Look at it on the Internet cement block is definitely tidal boundary here".
- [x] 2026-12-24 — sixth: q-closures-nitinat-pool "a", "At the upper end of the pool, 1,300 m" (it replaces the bend).
- [x] 2026-12-24 — seventh: q-closures-atnarko-lodge "yes", "Yes, move it". q-closures-atnarko-camp "no", "No, keep our point", with "We should look more".

## Built
Pages are the PDF's. Each cut's `_note` holds the evidence, why this point and the alternatives.

| Water | Line, metres up the river | What changes for an angler | Sure |
|---|---|---|---|
| Nass, signs below the Meziadin (p.59) | 189,239 to 188,725 | 513 m closes Aug 8-Sept 15, and for salmon Apr 1-Sept 15 | medium |
| Skeena at the Babine (DFO) | the gauge, 337,741, to 335,400 | 2.3 km is closed for sockeye all year | high |
| Skeena, top of Hell's Gate (p.59, DFO) | 123,961 to 125,460 | 1.5 km closes for salmon July 1-Aug 31 and needs the licence July 1-Sept 30 | medium |
| Little Campbell, two white signs (p.24) | 957 to 1,647 | 690 m closes Aug 15-Sept 30, for salmon too | medium |
| Nemes and Lougheed loops, Oliver (p.76) | whole | the river's rules: closed Apr 1-June 30 and Oct 1-Nov 15, release rainbow trout, no powered boats | high |
| Kasiks, signs below the Upper Pool (DFO) | 17,653 to 17,200 | 450 m closes for coho Sept 1-Oct 31 | medium |
| Quinsam, signs at the Cold Creek Bridge (p.20) | 3,308 to 3,035 | 273 m closes all year | medium |
| Yakoun, signs below the lake (p.21) | 46,045 to 45,765 | 280 m closes Oct 1-Apr 30 | low |
| Wahpeeto, a second falls at the gorge (p.21) | new, 3,475 to 3,575 | 100 m more closes all year; ours at 4,036 to 4,137 stays | low |
| Nass, tidal boundary (DFO's general rule) | 1,805 to 4,732 | 2.9 km is tidal water | medium |
| Oxbow line 356557229 above 2,431 m, a hill stream (p.76) | new cut | 766 m closes Apr 1-June 30 | high |
| Oxbow line 356528832 from the lake to 2,359 m, a ditch (p.76) | new cut | 1.8 km closes Apr 1-June 30 | medium |
| Park Rill at Oliver, its last 482 m (p.76) | off the oxbows | closes Apr 1-June 30, like the creek above it | high |
| The line at Oliver 356548176, no oxbow (p.76) | off the oxbows | closes Apr 1-June 30 | medium |
| The sewage pond and the low field, Okanagan Falls (p.76) | off the oxbows | two creeks with no name, closed Apr 1-June 30; the two ponds are in no water | high, medium |
| Nine old loops join the oxbows (p.76) | whole | the oxbows' rules: stream limits, no spring closure | high to medium |
| Nitinat, tidal boundary (DFO's words on the tidal part) | 23,306 to 24,606 | 1.3 km is tidal water: sea rules and the sea licence | medium |
| San Juan side channel 354087703 (p.20) | the cut at 681 m is gone | 681 m, and the loop 354087702 beside it (447 m), are river water: closed July 15-Aug 31 | medium |
| Atnarko, the coho sign near the lodge (DFO) | 2,339 to 2,865 | 526 m opens for coho Jan 1-Oct 15, with the creek 360471530 | medium |

- **Nitinat side channel 354087840:** it leaves the river above the line and comes back below it, so by RULINGS E21 only its lowest 115 m are tidal.
- **The nine loops:** three are atlas lakes with no name (329461526, 329461334, 329461401). Six are not in the atlas: their shapes come from
  OpenStreetMap (added lakes 30 to 35, `data/LICENSE-ODbL.md`). Ids 26 to 29 are taken by PR 1233 and PR 1268.
- **Loop 44** (Oxbow 32, Oliver) is mostly reeds today; the audit is sure of the loop, not of the water.
- **Nass:** the rule has two stretches that meet at the Meziadin. One stretch from the signs would have closed every creek above Meziadin Lake too, against
  RU-14. The note "signs nobody has placed" (`nass_river.r2b`, T1800) is gone.
- **The loops** get the names of the 1999 air photo plates, "Nemes Oxbow" and "Lougheed Oxbow": proposals until he agrees.
- RULINGS E75 to E84, E86 to E89.

## Not covered
Weaver Creek is T1807. The eleven fair loops and the four dry ones stay out, and the ones the last audit is not sure of stay as they are.

## Done when
- `test_t1806_second_answers.py` passes.
- The data build's binding diff shows only the changes in `tickets/T1800-files/mac-checks.md`.
