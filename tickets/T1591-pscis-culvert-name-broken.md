# T1591 — A culvert's stream name is broken in the source (U+FFFD)

Status: OPEN — found 2026-12-14 by T1576's tiles lane; not owner-picked yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1591 | A culvert's stream name is broken in the source (U+FFFD) | OPEN | — | owner picks how to guard 8 rows DataBC itself holds broken (see Found) |

Found by T1576's tiles lane (not a size win): atlas `obstacle.water` = "F ��������405 (7.79k)" on pscis:7545. Already broken
in `data/source/bc/pscis_crossings.gpkg` (STREAM_NAME holds eight EF BF BD sequences), so lost at fetch, not in tiles.

## Work
1. Find why the fetch lost the bytes (encoding of the source download) and whether other rows are hit.
2. Fix at fetch; a refetched row shows the right name; a guard refuses U+FFFD in source names.

## Found (2026-12-14, the storage build chat's T1591 lane; mine)
- The bytes are broken upstream: the live DataBC WFS (`WHSE_FISH.PSCIS_ASSESSMENT_SVW`, `STREAM_CROSSING_ID=7545`)
  returns STREAM_NAME `F ` + eight U+FFFD + `405 (7.79k)`. Our fetch (`data/fetch_data.py` `fetch_wfs_paginated`)
  passes it through unchanged, so a refetch cannot repair it.
- 8 of 19,905 rows hold U+FFFD in a text column: STREAM_NAME on crossing 7545 (fid 6868); ASSESSMENT_COMMENT on fids
  6348, 6350, 6699, 6711, 6907, 6913, 7729 (lost apostrophes and dashes). Other BC sources not checked.
- A guard that refuses U+FFFD at fetch would fail every PSCIS fetch until DataBC fixes these rows. Nothing committed.
- Owner step: how to guard (the 8 rows named and allowed, a curated name, a blank name, or report upstream only).
