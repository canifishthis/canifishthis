# T1374 — "Wrong magic number for PMTiles archive": the crash kind is still climbing and now on 0.11.0

Status: OPEN — split out of T1005 (owner ask 2026-12-03: its own ticket); read the platform split first

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1374 | "Wrong magic number for PMTiles archive" crash kind, still climbing, now on 0.11.0 | OPEN | — | read the kind's platforms and pages on /crashes; crawler only, or real readers? then fix or class it |

Source: production crash kind c920e3c59673b7ec ("Wrong magic number for PMTiles archive", x128 on 2026-12-03, versions
0.8.1, 0.8.3, 0.8.4 and 0.11.0; it was x47 on 2026-11-22) and its sibling be0617731470214c ("Unable to parse the tile …
Unimplemented type: 3", x5). T1005 triaged both on 2026-11-22 as one search-engine renderer that answers a byte-range
request with bytes cached for another range of the same URL (every archive on R2 answers `Range: bytes=0-16383` with 206
and the `PM` magic), to be classed `crawler`. Read by `pipeline reports` in the T1373 close-out.

## Work
1. Read the kind on the production worker (`GET /crashes`, both hashes): platform tag (`web (crawler)` since 127296a64?),
   user agents, pages, and whether any 0.11.0 hit comes from a real browser or the phone apps.
2. Crawler only: make sure the worker classes it `crawler` (T1365's classes) so it leaves the defect list; record it.
3. A real reader: reproduce (the archive URL, the range, a cache in between), then fix where the bytes go wrong (a
   cache-busting range key, a retry on a bad header, or the Worker's range answer); never swallow the error (W46).

## Acceptance
The two hashes are either classed `crawler` with the evidence written here, or fixed and gone from the defect list for
7 days after the fix ships.

Depends: T1005 (the triage), T1365 (worker classes). Size: S. Owner: no.
