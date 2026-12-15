# T1588 — Map tiles compressed better (zstd or deflate with a trained dictionary)

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1588 | Map tiles compressed better (zstd or deflate with a trained dictionary) | OPEN | — | speed tested: decode faster (zstd) or equal, draw not measured without a reader; owner decides codec, then a lane |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

## Work
1. Speed tests first (as T1583): tile decode time on both phones, the map's first draw and a pan, before and after.
2. Options measured on a 1-in-20 sample (est): zstd 19 + 32 KB dictionary atlas -12.5, basemap -15.8 MB (Android
   needs a library, iOS vendored C); deflate + preset dictionary -7.8 / -9.8 MB (zlib `setDictionary`, no new library;
   the web needs pako). The tile server is ours (`app/apps/mobile/modules/tile-server/*/PmTilesReader.*`), so the codec
   is free; the file's tile compression byte changes, a format change the app and data ship together.
3. Overlaps T1445 (brotli plan): read it first.

Speed report (2026-12-14): [T1588-files/speed.md](T1588-files/speed.md).
