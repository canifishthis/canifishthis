# T1808 — The sea drawn as lakes

Status: IN PROGRESS — built 2026-12-25, waits for the data build and the Mac test.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1808 | The sea drawn as lakes | IN PROGRESS | feat(T1808) | the data build, the Mac test |

Release: this release
Affects: data

## Owner
- [x] 2026-12-24 — findings page, isbug-r50-ponds-1 (a bay of False Creek is an "Unnamed lake" with a lake's rules): "Yes, fix it". His note: "Just remove it ??"
- [x] 2026-12-24 — findings page, q-words-107 (up to 131 more): "The sure ones become tidal, big lagoons come to you". His note: "Remove them?"
- [x] 2026-12-24 — findings page, q-words-113 (Kitsilano Pool, houses in Tsawwassen, a port yard near Prince Rupert are lakes in the app): "Yes, take them off". No note.
- [x] 2026-12-24 — q-words-110, Wyclees Lagoon: yes, tidal water, the Docee River keeps its own part above it.
- [x] 2026-12-24 — q-words-111, Elizabeth Lagoon: yes, tidal water.
- [x] 2026-12-24 — q-words-112, the four smaller ones: "Yes, all four stay lakes", and his note: "Could you try to look up if this is right? Make sure how lagoons handled "
- [x] 2026-12-24 — q-words-115, 17 small shapes that B.C.'s shore map calls a lagoon of the sea: "All 17 stay lakes". No note. (Suggested was: 16 tidal.)

## The problem
The coast rule (E21) walks stream lines only, so no lake shape was ever tested against the sea. A test by map alone does not work: the Freshwater Atlas puts every
lake shape inside its land, the False Creek one too, and DFO's tidal shape is shading that also covers real lakes (Clowhom Lake, 56 m up).

## How the shapes were read (2026-12-25)
228 shapes: every nameless lake with more than 5% inside DFO's tidal shape (220), and every one that the base map draws as ocean (8 more, all mountain
water at 54 to 877 m where the base map is wrong). Each was looked at from the air, with its height, its distance from the coastline and the lines on it.

| Kind | Shapes | What happens |
|---|---|---|
| Surely the sea | 3 | off the map as lakes, tidal |
| Big lagoons behind a narrow way out | 5, and Upper Lagoon outside DFO's shape | Wyclees and Elizabeth are tidal, four stay lakes (owner) |
| Everything else: ponds and small lagoons with a bank before the sea, pieces of rivers and creeks at their mouths | 220 | stay as they are |

The three: False Creek at David Lam Park, the man-made Swy-a-Lana sea pool in Nanaimo with its 26 m outlet line, and a hollow on a wave-washed rock (0.03 ha).

Two small ones come nearest to the sea and cannot be told from the air, so they stay: 51.60577, -127.74398 (0.49 ha) and 51.92909, -128.15461 (3.9 ha).

## How a lagoon is handled (looked up 2026-12-25)
1. Is it the sea? Federal law decides first (Pacific Fishery Management Area Regulations, 2007): it names Wyclees Lagoon as Subarea 10-11. Where the law names
   nothing, B.C.'s own maps of the sea shore do (ShoreZone's class "Hanging Lagoon", the 1:250,000 coastline): Elizabeth Lagoon is on them.
2. Where step 1 finds no sea, a creek ends where it meets that water: DFO's rule, "a straight line drawn between the two most seaward points of land located on either side of the mouth
   of a river or stream" (definitions page). So the creek between a lake and the sea makes the lake fresh water. Step 1 wins:
   Wyclees and Elizabeth have a short way out too (261 and 169 m), and it is the sea like the lagoon.
3. The four that stay lakes are on neither map as sea; each has such a creek (91, 193, 57 and 47 m). No survey of salt or tide was found for them.
17 small shapes (0.1 to 3.9 ha) have the class "Hanging Lagoon" too and are lakes in the app. They stay lakes (owner): the class alone does not make a
shape the sea.

## Built
- A lagoon that was a part of a river (`part_of`, Wyclees and the Docee): the river keeps its water above it, and the short way out to the sea is tidal too. The new cut
  `docee_river__wyclees_lagoon` (`cuts.json`) names that end: "Wyclees Lagoon → Long Lake outlet".
- `data/curated/waters/sea_shapes.json`: one row a shape, with the evidence, what speaks against it and the owner's words.
- `pipeline/atlas/splits/sea_shapes.py`: each shape and the lines its row names are tidal in the atlas's one tidal record (owner `sea:<waterbody key>`). So no
  rule binds there, it is no lake on the map, and its shape joins the "Tidal water" area. A tap there opens nothing, like the rest of the sea (P52).
- The build stops when a shape is gone, has a name, or belongs to a water with a page (but for a `part_of` river that keeps water above it).
- A lake's own shape joins the tidal area alone, without the 25 m strip along the line through it (`tiles/export.py`).
- `data/curated/waters/not_water.json` and `pipeline/atlas/waters/not_water.py`: the three of q-words-113 are no water to fish, so the atlas leaves their
  shapes out: no rules, no lake drawn, in no list. DFO's "Tidal water" colour, which covers the Tsawwassen houses today, is not changed. The build stops when such a shape has a name, has a creek through it, or is gone from the source.
- RULINGS E96 and E97.

## Not changed
- A fourth shape near Prince Rupert (54.2325, -130.2916, 6.5 ha), mostly filled, stays a lake.

## Done when
- `test_t1808_sea_shapes.py` passes.
- The new atlas shows it: `tickets/T1800-files/mac-checks.md`, T1808.
