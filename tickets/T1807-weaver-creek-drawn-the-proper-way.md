# T1807 — Weaver Creek drawn the proper way

Status: IN PROGRESS — built 2026-12-24, waits for the data build and the Mac test.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1807 | Weaver Creek drawn the proper way | IN PROGRESS | feat(T1807) | the data build and the Mac test |

Release: this release
Affects: data

## Owner
- [x] 2026-12-24 — findings page, q-closures-weaver2: "a", "Yes, move the point and draw the creek". His note: "Okay you convinced me. But we need to
  correct the creek the proper way so the graph builds nice for tributaries and the format works properly with the fwa. Can you plan this out? "
- [x] 2026-12-24 — findings page, q-closures-weaverplan: "a", "Yes, take it off, for this creek only": the 312 m of government line where there is no creek.
  Every other government line stays (his words of 2026-10-29).

## The problem
The Freshwater Atlas lets Weaver Creek (blue line 356303490) meet Sakwi Creek (356357734) beside the settling pond of the spawning channel. The real creek
goes under bridge No. 3 and through the dam pond, and meets Sakwi Creek 446 m lower. So bridge No. 3 shows no creek, and 446 m of river that is really
Sakwi Creek reads open. Evidence: the cut's `_note` and `fwa_corrections.json`.

## Built
`data/curated/waters/fwa_corrections.json`, applied by `pipeline/atlas/graph/fwa_corrections.py` inside `load_stream_fids`, where every atlas reader takes the
stream rows. The fetched file is pinned by its bytes and is not edited. The graph, tributaries, cuts, gauges and drawn lines follow by themselves.

| Line | Before | After |
|---|---|---|
| Weaver Creek 356303490, 2,212.5 m and up | past the settling pond | the last 188 m of 356328559 with the dam pond, 654 m drawn from OpenStreetMap, then its own line from mark 2,971 m (now 3,055 m) |
| Its marks 2,212.5 to 2,659 m | Weaver Creek | the end of Sakwi Creek (its marks go up by 446.5 m) |
| Its marks 2,659 to 2,971 m | Weaver Creek | taken off |
| The creek from the east, 356328559 | joins at 2,212.5 m | joins Weaver Creek at 2,400 m, above the dam pond |
| Side creek 356150807 | joins Weaver Creek | joins Sakwi Creek, with a code under Sakwi's |

- **The closure's cut did not change:** it is anchored on Sakwi Creek's mouth, so it follows to 2,212.5 m. The creek from the east then joins inside the
  closed part, so it reads closed as well. The side creek 356150807 (311 m) joins Sakwi Creek now, and both read open: since T1752 (RULINGS T28,
  owner 2026-12-22, "No, leave these creeks out") Sakwi Creek, named only as the closure's end, is not in it. So the 446 m still read open, as Sakwi Creek.
- **The water facts** (gradient, barriers, fish records, launches) read the Province's own rows. `AtlasIndex` gives them the sections in the Province's numbers.
  Its
  length, size, main stem and distances from its mouth are read on the corrected line (`AtlasIndex.corrected_spans_by_item`, `streams_lines.corrected`).
  The 654 m drawn have no government row: a launch there finds its water only when a government line runs within 100 m (about half of the stretch).
- **Guards:** the build stops when the Province's rows differ from the pinned ones, when a piece does not touch the next, when a metre of a rebuilt line is
  used twice or lost, when a creek would join nothing or have a code the graph drops, and when the evidence or his words are missing.
- New words on the Sources page, proposed: "A short stretch of Weaver Creek."
- RULINGS E85.

## Done when
- `test_t1807_fwa_corrections.py` passes (the Province's own rows, saved from its map service).
- The new atlas shows it: `tickets/T1800-files/mac-checks.md`, T1807.
