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
- `added_lakes.geojson` id 26: the atlas's river outline cut at the line of Seven Mile Dam (the Province's dam layer), up to the border:
  422 ha, 14.7 km along the river. Its evidence is in the feature's own note. Name in `name_variants.json`.
- The three rows of the book that name it now name this lake (`matched`, `book_name_links.json`): the Pend d'Oreille River row, the row of
  its tributaries ("INCLUDES tributaries of the reservoirs behind Waneta Dam and Seven Mile Dam"), and "SEVEN MILE RESERVOIR".
- The tributaries row names Waneta Reservoir too, for the same words: a creek that ends in a lake is walked from the lake.
- RULINGS K13 (this), W3 (Maria Slough, no change). The Moffat Creek falls keep their place; the answer and evidence are in the cut's `_note`.

## Mac check (needs a new atlas)
The binding diff must show only these, all in Region 4 MU 4-8:
- the Pend-d'Oreille River above Seven Mile Dam: `lake` rules in, `stream` rules out. Its creeks keep "Bull trout catch and release" and
  "Bait ban, June 15-Oct 31". The river, both lakes and the Salmo River must NOT take those two rules as tributaries.
- if a creek of Waneta Reservoir gains the tributaries row, that is meant.
On the page of Seven Mile Reservoir on July 18: trout and char 5 a day. On the map the lake must be drawn once, not over a river outline.

## Found while building, not changed
The app's "Waneta Reservoir" is only the lowest 0.8 km above Waneta Dam (19 ha in the atlas). The 8.5 km from there up to Seven Mile Dam is
the same reservoir, but still a stream in the app. Asked on the findings page.

## Owner
- [x] 2026-12-23 — "Is Seven Mile Reservoir a lake or a stream?" → "Lake, like Waneta" (option picked on the findings page)
- [x] 2026-12-23 — Dead fish as sturgeon bait: "Is it right for Maria Slough?" →
  "Yes, the same as the other side channels :: Nothing changes."
- [x] 2026-12-23 — "Which falls end the catch and release part?" (Moffat Creek) → "9.95 km, as now" (picked there)
- [ ] 2026-12-23 — Is the rest of Waneta Reservoir, up to Seven Mile Dam, a lake too?
