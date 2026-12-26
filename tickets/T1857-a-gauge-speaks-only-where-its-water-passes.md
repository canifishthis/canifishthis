# T1857 — A gauge speaks only for the water that passes it

Status: IN PROGRESS — built in the cloud on made-up data; waits for the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1857 | A gauge speaks only for the water that passes it | IN PROGRESS | — | the data build on the Mac |

Release: this release
Affects: both apps, data

Source: the bug hunt (r24-network-1, r24-network-2, r29-far-1), confirmed by the owner on the findings page.

## What was wrong, and what changes
1. **The Kitsumkalum took the Skeena's gauges and size from mouth to source.** It owns braids drawn on the Skeena's code, so it was read as a side
   channel of the Skeena. Now a river with a main line on a code of its own is never a side channel; only its braids take the bigger river's answer
   (`panels.side_channel_waters`). A general rule: no name is listed. Nicomen Slough, all on the Fraser's code, stays as it was.
2. **The answer of a river's lower end climbed to its source.** Where no gauge may speak for a main-line piece, two later steps filled it from the piece
   below: through side channels and ponds (`stream_polygons`, `water_line_gaps`). Now they stop at a main-line piece without an answer. Joins drawn
   inside a wide river (Gravel Slough) are still filled.
3. **A gauge below a dam spoke for a whole area** (r29-far-1). The colour of an area without a chosen gauge leans on the gauge with the most land, and that is
   often one below a big dam. Now such a gauge steps back where the area's other gauges measure at least a fifth of the land
   (`DAM_STEPS_BACK_SHARE`). The flow file's rows carry the dam's mark and the land inside the area (`basins.land_inside`); an older app reads them as before.

## What it changes, from the staging release of 2026-12-24
713 pieces of 285 named rivers, 2,013 km, lose a colour: about 2 of every 100 km of named river that have one. 24 of them (445 km) said "upstream" of a gauge
that is below. The most: Chilcotin 129 km, Moberly 93, Adams 79, Flathead 64, Salmon 64, Weissener Creek 54, Goat 53, Lillooet 52, Nicola 45, Nadina 43.
Against it: about 147 km of these estimates were fair (the river is nearly as big there). 823 ponds beside those pieces turn grey with them.

The dams: the word of 11 areas changes on the feed of 2026-12-24. Better: Lower Arrow Lake High → Normal, Fraser Canyon Low → Normal, Twan Creek
Normal → Very low, Upper Peace Normal → Very high, and six more. Worse: Francois Lake Low → Very low.

## What the Mac must look at
- Lower Arrow Lake's colour comes from the Salmo River and not from the Columbia at Birchbank.
- After the build: the count of river pieces with an answer, before and after. Expect about 713 fewer main-line pieces and 823 fewer ponds; twice that: stop.
- The Kitsumkalum shows its own gauges or none, never "Skeena River at Usk". Alec Chief Creek the same.
- No main-line piece says "upstream" of a gauge that stands below it: Adams, Goat, Flathead, Nicola.
- Bridge River (0.3 km) and Quinsam River (11.4 km) get a hole between two coloured pieces. The Quinsam's needs a look.

## Owner
- [x] 2026-12-24 — Is it a bug that the Kitsumkalum shows the Skeena's gauges? (r24-network-1) yes, "Make sure we use general rules"
- [x] 2026-12-24 — Is it a bug that upper rivers take the answer of the lower river? (r24-network-2) yes
- [x] 2026-12-24 — Take the colour away on these rivers? (q-words-77, with the list) "Take the colour away there"
- [x] 2026-12-24 — When does a gauge below a dam step back? (q-words-78) "Only when other gauges measure a fifth of the land". His note: "I think we
  should run an audit on the way we do donor gauges now that opus 5.6 is amazing. We want a really good mix of accuracy and breadth. We want as many
  streams as possible with results but still having acciracy" (the audit is its own thread).
