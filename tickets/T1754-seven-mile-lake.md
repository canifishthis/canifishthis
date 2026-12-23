# T1754 — Seven Mile Reservoir is a lake, as Waneta Reservoir is

Status: IN PROGRESS — built; waits for review and the Mac's atlas and data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1754 | Seven Mile Reservoir is a lake | IN PROGRESS | — | review, the Mac's atlas and data build, merge |

Release: this release
Affects: data

Source: the answers audit, `q-answers-3` on the findings page.

## What was wrong
The B.C. atlas draws the reservoir behind Seven Mile Dam (Pend-d'Oreille River, Region 4) as a part of the river. So the app gave it the
stream limits (keep 2 trout and char, one line). The book has it in one row with Waneta Reservoir, which the app calls a lake.

## What was built
- `added_lakes.geojson` id 26: the atlas's river outline from Seven Mile Dam (the Province's dam layer) to the mouth of the Salmo River: 359 ha,
  10.5 km. Those are the two ends of the stretch that carried the name before (`name_variants.json`, now replaced by the lake's own name).
  Its evidence is in the feature's own note.
- The three rows of the book that name it now name this lake (`matched`, `book_name_links.json`): the Pend d'Oreille River row, the row of
  its tributaries ("INCLUDES tributaries of the reservoirs behind Waneta Dam and Seven Mile Dam"), and "SEVEN MILE RESERVOIR".
- The tributaries row names Waneta Reservoir too, for the same words: a creek that ends in a lake is walked from the lake.
- RULINGS K13 (this), W3 (Maria Slough, no change). The Moffat Creek falls keep their place; the answer and evidence are in the cut's `_note`.

## Mac check (needs a new atlas)
- The build must not list the cuts Seven Mile Dam and Seven Mile Reservoir head as "not made": they stand at the lake's two edges.
- The binding diff must show only these, all in Region 4 MU 4-8: the river from Seven Mile Dam to the Salmo gets `lake` rules and loses
  `stream` rules; its creeks keep "Bull trout catch and release" and "Bait ban, June 15-Oct 31". The river, both lakes and the Salmo River
  must NOT take those two rules as tributaries. A creek of Waneta Reservoir may gain them; that is meant.
- Seven Mile Reservoir on July 18: trout and char 5 a day with bull trout released, kokanee 15 (0 before). The lake is drawn once on the map.
- The lake starts where the atlas line has its break, about 130 m below the dam. Gauge 08NE119 stands on this stretch: see where it goes.
- The website address of the new lake is not in `app/seo/slug-map.json` yet; the web build adds it.

## Found while building, not changed
Two more pieces of the same reservoirs are streams in the app: Waneta Reservoir above its lowest 0.8 km (8.5 km, up to Seven Mile Dam), and
Seven Mile Reservoir above the Salmo River (about 4 km, up to the U.S. border). Asked on the findings page.

## Owner
- [x] 2026-12-23 — "Is Seven Mile Reservoir a lake or a stream?" → "Lake, like Waneta" (option picked on the findings page)
- [x] 2026-12-23 — Dead fish as sturgeon bait: "Is it right for Maria Slough?" →
  "Yes, the same as the other side channels :: Nothing changes."
- [x] 2026-12-23 — "Which falls end the catch and release part?" (Moffat Creek) → "9.95 km, as now" (picked there)
- [ ] 2026-12-23 — Are the other 12.5 km of the two reservoirs a lake too?
