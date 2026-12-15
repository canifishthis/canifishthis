# T1578 — The Facts map still takes a very long time to open

Status: DONE — f59ace969; for rc.5

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1578 | Facts map still slow to open | DONE | f59ace969 | — (owner tries Fraser River and a lake on rc.5) |

Source: owner 2026-12-14, on the rc.3 build (Fraser River, Bridge Creek):
"Also it still takes a very long time to openopening from depth has no greyed out stuff for not selected items".
"Still": T1506 (Facts map opens fast) and T1569 (stream tap to Conditions, merged #915) did not make it fast enough.

## Work
Measure the Facts tab's map open on the emulator, from a stream and from a lake, from Runs and from Depth. Find the
slow step and fix it. Report the numbers in words (no proof pictures in git). Phone first; check web too.

## Cause (Claude, measured on the n1_pixel_mapbox emulator, test bed `facts-ways`)
The window and the map were not the slow part: from the card's first commit to the window's fit took about 30 ms. The card
could not commit because the JS thread was held, only on the first card of a session:
- **A lake with access marks** (Cultus Lake): its key drew every access icon (`access-icons.ts`: 7 groups, plain and
  brown, supersampled with a distance transform) and PNG-encoded 1.4 MB of pixels. The Facts page's render took
  1.5 s (stamps between the page's parts: 42 ms → 1538 ms around the pinned map). The browse map encoded them again on every
  lake window (its images follow `hasAccess`).
- **A water opened from the map** (a tap, not search): the card's shared-name line (`useSameNameLine`, T1425 B) built
  the whole search index and the shared-name lines in one piece, after reading all of core: the JS thread was held 1.0 s
  (Runs) and 4.6 s (Depth, one run) right after the `item_area` read. Search warms the index, so a water opened through
  search was fast: this is why the slowness came with the owner's way in, the map.

## Fix (f59ace969)
- The phone reads the access icons built (`access-pngs.built.ts`, compressed, about 32 KB a theme; `access-pngs.native.ts`).
  `app/tools/T1578.access-pngs.test.ts` holds every image to the drawing, pixel for pixel, and rebuilds the table
  (`UPDATE_ACCESS_PNGS=1`). The web keeps drawing them (`access-pngs.web.ts`: its first bundle does not carry the table).
  The phone map keeps its encoded images per theme (`native/images.ts`).
- The search index and the shared-name lines are built in slices (core `searchIndexSteps`, `sameNameOfIndexSteps`,
  `runSliced`; the release source maps its rows in slices): same answers (`searchIndex.sliced.test.ts`), the thread
  given back every 8 ms. Shared code: the web gets it too.

## Numbers (ms from the card's first render; first open of a session, then the same water again)
| water, way in | before: window asked | before: map drawn | after: window asked | after: map drawn |
|---|---|---|---|---|
| Cultus Lake, search, Runs | 1856 | 3340 | 135 | 905 |
| Cultus Lake, search, Depth | 1660 | 3063 | 88 | 826 |
| Fraser River, map tap, Runs | 1648-1855 | 1927-2299 | 826 | 921 |
| Fraser River, map tap, Depth | 1522-1711 | 1841-1870 | 1241 | 1416 |
| Bridge Creek, map tap (second water) | 134-188 | 599-1116 | 142-190 | 801-1079 |
| any of them again | 100-469 | 518-1327 | 93-177 | 695-1006 |

Worst JS stall during a first Fraser open: 947-1234 ms before, 299 ms (Runs) and 588 ms (Depth) after (both after the
map's fit, not before the card). Runs: `t1578-stamps`, `t1577-frames` (before) and `t1578-after` (after), in the test bed's
out folder, not in git. Left as it is: a first Fraser open still waits about 0.6 s on the session's first SQLite reads
(the reads queue one at a time); not a held thread.
