# T1721 — Drinking water areas: close each creek exactly at the area's line

Status: OPEN — found by the second review of T1720; not started.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1721 | Drinking water areas: close each creek exactly at the area's line | OPEN | — | a clean cut for the four areas, a line for the Sooke River from the bylaw's map, an atlas build, a second review |

Release: next release
Affects: data

## Why
The app cuts these four areas where a creek first enters and last leaves, and counts a creek that runs along the line as inside. That was
fine for an access notice. With a no-fishing rule (T1720) it closes water the bylaw does not. Measured on 2026-12-22 from B.C.'s stream
lines and the area's outline:

| creek | in the bylaw's area | the app would have closed | today, with T1720 |
|---|---|---|---|
| Sooke River (gnis:25725) | about 0.8 km inside the app's outline; about 1.8 km on the bylaw's own map | 8.7 km below it as well | left out: reads open |
| Waugh Creek (gnis:2849) | about 0.9 of 10.8 km | about 7.9 km | left out: reads open |
| no name (354148119), Greater Victoria | the rest | about 1.9 km outside | closed too far |
| no name (354154480), Greater Victoria | the rest | about 1.4 km outside | closed too far |
| no name (356316693), Coquitlam | the rest | about 0.5 km outside | closed too far |

On the Sooke River the bylaw's 2026 map (T1720's source, PDF page 45) takes in about 1 km more than the app's
outline (read off the picture, good to tens of metres).

## The change
1. Give the four areas a clean cut (E30, as the ecological reserves have), as their own entry in `area_closures.json`, so that military land
   does not move with them.
2. A curated cut on the Sooke River where the bylaw's line crosses it, if the clean cut does not reach it.
3. Take the Sooke River and Waugh Creek out of `outside_items` in `local_closures/region-1.json`.

## Done when
- `python -m pipeline.regs.local_closures --outside <bundle.sqlite>` lists nothing.
- The Sooke River reads closed from the bylaw's line up to the lake, and keeps its own row (Synopsis Region 1) below it.

## Owner
- [ ] 2026-12-22 — The place of the Sooke River line, with a picture, when it is built. His yes to the closures (T1720) covers the rule.
