# T1808 — The sea drawn as lakes

Status: IN PROGRESS — built 2026-12-25, waits for the data build and the Mac test.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1808 | The sea drawn as lakes | IN PROGRESS | feat(T1808) | the data build, the Mac test, the owner's answer on the big lagoons |

Release: this release
Affects: data

## Owner
- [x] 2026-12-24 — findings page, isbug-r50-ponds-1 (a bay of False Creek is an "Unnamed lake" with a lake's rules): "Yes, fix it". His note: "Just remove it ??"
- [x] 2026-12-24 — findings page, q-words-107 (up to 131 more): "The sure ones become tidal, big lagoons come to you". His note: "Remove them?"
- [x] 2026-12-24 — findings page, q-words-113 (Kitsilano Pool, houses in Tsawwassen, a port yard near Prince Rupert are lakes in the app): "Yes, take them off". No note.
- [ ] 2026-12-25 — the big lagoons, one card on the findings page: Wyclees Lagoon, Elizabeth Lagoon and four smaller ones.

## The problem
The coast rule (E21) walks stream lines only, so no lake shape was ever tested against the sea. A test by map alone does not work: the Freshwater Atlas puts every
lake shape inside its land, the False Creek one too, and DFO's tidal shape is shading that also covers real lakes (Clowhom Lake, 56 m up).

## How the shapes were read (2026-12-25)
228 shapes: every nameless lake with more than 5% inside DFO's tidal shape (220), and every one that the base map draws as ocean (8 more, all mountain
water at 54 to 877 m where the base map is wrong). Each was looked at from the air, with its height, its distance from the coastline and the lines on it.

| Kind | Shapes | What happens |
|---|---|---|
| Surely the sea | 3 | off the map as lakes, tidal |
| Big lagoons behind a narrow way out | 5, and Upper Lagoon outside DFO's shape | the owner decides, one by one |
| Everything else: ponds and small lagoons with a bank before the sea, pieces of rivers and creeks at their mouths | 220 | stay as they are |

The three: False Creek at David Lam Park, the man-made Swy-a-Lana sea pool in Nanaimo with its 26 m outlet line, and a hollow on a wave-washed rock (0.03 ha).

Two small ones come nearest to the sea and cannot be told from the air, so they stay: 51.60577, -127.74398 (0.49 ha) and 51.92909, -128.15461 (3.9 ha).

## Built
- `data/curated/waters/sea_shapes.json`: one row a shape, with the evidence, what speaks against it and the owner's words.
- `pipeline/atlas/splits/sea_shapes.py`: each shape and the lines its row names are tidal in the atlas's one tidal record (owner `sea:<waterbody key>`). So no
  rule binds there, it is no lake on the map, and its shape joins the "Tidal water" area. A tap there opens nothing, like the rest of the sea (P52).
- The build stops when a shape is gone, has a name, or belongs to a water with a page.
- A lake's own shape joins the tidal area alone, without the 25 m strip along the line through it (`tiles/export.py`).
- `data/curated/waters/not_water.json` and `pipeline/atlas/waters/not_water.py`: the three of q-words-113 are no water to fish, so the atlas leaves their
  shapes out: no rules, no lake drawn, in no list. DFO's "Tidal water" colour, which covers the Tsawwassen houses today, is not changed. The build stops when such a shape has a name, has a creek through it, or is gone from the source.
- RULINGS E96 and E97.

## Not changed
- A fourth shape near Prince Rupert (54.2325, -130.2916, 6.5 ha), mostly filled, stays a lake.

## Done when
- `test_t1808_sea_shapes.py` passes.
- The new atlas shows it: `tickets/T1800-files/mac-checks.md`, T1808.
