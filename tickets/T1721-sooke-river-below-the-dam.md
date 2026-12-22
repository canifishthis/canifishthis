# T1721 — Sooke River: the last kilometre of the drinking water area below the dam

Status: OPEN — found while building T1720; not started.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1721 | Sooke River: the last kilometre of the drinking water area below the dam | OPEN | — | place the line from the bylaw's map, a cut in `cuts.json`, an atlas build, a second review |

Release: future
Affects: data

## Why
The Greater Victoria bylaw's 2026 map (T1720's source, PDF page 45) takes in about 1.6 km of the Sooke River below Sooke Lake. The
app's area, from OpenStreetMap, takes in about 0.6 km. So about 1.0 km of river would still read open after T1720. Both lengths were
measured from the map picture in the PDF, so they are good to tens of metres, not better.

## The change
A curated cut on the river (gnis:25725) where the bylaw's line crosses it, then a one-stretch closure up to the area. `check_entry` in
`local_closures.py` allows a whole water or an area only, so it needs a third shape: one named stretch.

## Done when
- The cut is shown to the owner on a map beside the bylaw's own map, and he agrees with the place.
- The river reads closed from that line up to the lake, and keeps its own row (Synopsis Region 1) below it.

## Owner
- [ ] 2026-12-22 — The place of the line, with a picture, when it is built. His yes to the drinking water closures (T1720) covers the rule.
