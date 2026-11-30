# T1336 — Stage keys miss bc_boundary.geojson and the synopsis PDF; book_name_links admin_targets is read by nothing

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1336 | Stage keys miss bc_boundary.geojson and the synopsis PDF; book_name_links admin_targets is read by nothing | OPEN | — | key the two files in tiles_key / sources(); decide admin_targets (wire it or drop it) |

Source: T1333 stage 2 reviews, 2026-11-30 (not caused by T1333).
## Work
1. Tiles and deliver read `bc_boundary.geojson`, deliver reads `SOURCE.synopsis_pdf`: neither key holds them (AGENTS 62).
2. `book_name_links.json` `admin_targets` is carried by `regs/matching/matcher.py`, read by nothing: wire it or drop it.
## Acceptance
A test fails when either file changes and its stage key does not; admin_targets resolves (a test) or is gone.
Depends: T1333 step 2. Size: S. Owner: no. Default: key both; drop admin_targets.
