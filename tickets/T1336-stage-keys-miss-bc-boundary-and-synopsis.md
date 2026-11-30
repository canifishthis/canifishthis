# T1336 — Stage keys miss bc_boundary.geojson and the synopsis PDF; book_name_links admin_targets is read by nothing

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1336 | Stage keys miss bc_boundary.geojson and the synopsis PDF; book_name_links admin_targets is read by nothing | OPEN | — | key the two files in tiles_key / sources(); decide admin_targets (wire it or drop it) |

Source: T1333 stage 2 reviews (2026-11-30), found while moving the readers; not caused by T1333.

## Work
1. `pipeline/build.py`: the tiles stage reads `bc_boundary.geojson` (`deliver/tiles/__main__.py`) and the deliver
   stage reads it (`deliver/bundle/build.py`) and `SOURCE.synopsis_pdf`; neither key holds them, so a changed outline
   or PDF leaves stale tiles / bundle (AGENTS 62). Key each by its file, as T1333 keys the layer files.
2. `data/curated/regulations/book_name_links.json` `admin_targets` (7 rows: a park, WMA or watershed by feature id) is
   carried by `regs/matching/matcher.py` and read by nothing downstream. Wire it to the area resolver or drop the field.

## Acceptance
A test that fails when either file changes and its stage key does not; admin_targets either resolves (a test) or is
gone from the file and the model.
Depends: T1333 step 2 (the keys' new shape). Size: S. Owner: no. Default: key both; drop admin_targets (read by nothing).
