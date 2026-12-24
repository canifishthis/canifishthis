# T1857 — A gauge speaks only for the water that passes it

Status: IN PROGRESS — built in the cloud on made-up data; waits for the owner's word on the list of rivers and for the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1857 | A gauge speaks only for the water that passes it | IN PROGRESS | — | q-words-77 on the findings page; the data build on the Mac |

Release: this release
Affects: data

Source: the bug hunt (r24-network-1, r24-network-2), confirmed by the owner on the findings page.

## What was wrong, and what changes
1. **The Kitsumkalum took the Skeena's gauges and size from mouth to source.** It owns braids drawn on the Skeena's code, so it was read as a side
   channel of the Skeena. Now a river with a main line on a code of its own is never a side channel; only its braids take the bigger river's answer
   (`panels.side_channel_waters`). A general rule: no name is listed. Nicomen Slough, all on the Fraser's code, stays as it was.
2. **The answer of a river's lower end climbed to its source.** Where no gauge may speak for a main-line piece, two later steps filled it from the piece
   below: through side channels and ponds (`stream_polygons`, `water_line_gaps`). Now they stop at a main-line piece without an answer. Joins drawn
   inside a wide river (Gravel Slough) are still filled.

## What it changes, from the staging release of 2026-12-24
713 pieces of 285 named rivers, 2,013 km, lose a colour: about 2 of every 100 km of named river that have one. 24 of them (445 km) said "upstream" of a gauge
that is below. The most: Chilcotin 129 km, Moberly 93, Adams 79, Flathead 64, Salmon 64, Weissener Creek 54, Goat 53, Lillooet 52, Nicola 45, Nadina 43.
Against it: about 147 km of these estimates were fair (the river is nearly as big there). 823 ponds beside those pieces turn grey with them.

## What the Mac must look at
- After the build: the count of river pieces with an answer, before and after. Expect about 713 fewer main-line pieces and 823 fewer ponds; twice that: stop.
- The Kitsumkalum shows its own gauges or none, never "Skeena River at Usk". Alec Chief Creek the same.
- No main-line piece says "upstream" of a gauge that stands below it: Adams, Goat, Flathead, Nicola.
- Bridge River (0.3 km) and Quinsam River (11.4 km) get a hole between two coloured pieces. The Quinsam's needs a look.

## Owner
- [x] 2026-12-24 — Is it a bug that the Kitsumkalum shows the Skeena's gauges? (r24-network-1) yes, "Make sure we use general rules"
- [x] 2026-12-24 — Is it a bug that upper rivers take the answer of the lower river? (r24-network-2) yes
- [ ] 2026-12-24 — Take the colour away on these rivers? (q-words-77, with the list)
