# T1888 — The 47 m of the Kootenay River at the border get Lake Koocanusa's rules

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1888 | The 47 m of the Kootenay River at the border get Lake Koocanusa's rules | IN PROGRESS | — | the data build |

Release: this release
Affects: data

Source: q-answers-24 (2026-12-24). The river keeps 47 m between the U.S. border and the drawn edge of Lake Koocanusa. There the
app said "Burbot 2 a day"; the book (p.37) releases burbot in the reservoir and in the river upstream of the border.

## Owner
- [x] 2026-12-24 — q-answers-24, give these 47 m the rules of Lake Koocanusa? → yes, with the note "Maybe just drop this piece of
  stream? It is under lake?"

## Built
- Not dropped: the 47 m lie just below the lake's drawn edge, and they join the lake to the river that goes on through Montana and
  Idaho back into B.C.
- The Koocanusa row and each of its five rules name the lake and this stretch (`region-4.json`, through `curated_write`), as the
  Nilkitkwa Lake and Upper Arrow Lake rows do. The evidence stands in the cut `kootenay_river__kootenay_koocanusa`.
- Tests: `test_t1888_koocanusa_border.py`. No atlas in the cloud: the build must show the stretch bound (below).

## What the build must show
- The Kootenay River's part "B.C. border → Lake Koocanusa outlet": burbot release, bull trout as on the lake. No other part changes.
