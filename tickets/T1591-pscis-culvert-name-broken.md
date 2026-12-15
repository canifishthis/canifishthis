# T1591 — A culvert's stream name is broken in the source (U+FFFD)

Status: OPEN — found 2026-12-14 by T1576's tiles lane; not owner-picked yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1591 | A culvert's stream name is broken in the source (U+FFFD) | OPEN | — | a fix at fetch, or a curated name; small |

Found by T1576's tiles lane (not a size win): atlas `obstacle.water` = "F ��������405 (7.79k)" on pscis:7545. Already broken
in `data/source/bc/pscis_crossings.gpkg` (STREAM_NAME holds eight EF BF BD sequences), so lost at fetch, not in tiles.

## Work
1. Find why the fetch lost the bytes (encoding of the source download) and whether other rows are hit.
2. Fix at fetch; a refetched row shows the right name; a guard refuses U+FFFD in source names.
