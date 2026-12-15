# T1598 — A phone never keeps 0-byte map font files

Status: OPEN — found 2026-12-15 by the T1587 font lane on the test bed; cause unknown, needs a repro before any fix

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1598 | A phone never keeps 0-byte map font files | OPEN | — | find who wrote the stubs; refuse and report a bad font install (W46) |

Source: the T1587 font lane (PR #968), on n1_pixel_mapbox. My notes from the storage build restart page:
n1_pixel_mapbox's 768 map-assets glyph files were 0-byte stubs stamped 2026-12-04 07:33 (that device's install), so the
device drew NO map labels. The release's own map-assets-1 holds 768 real files. The lane wrote the release bytes in
(sha256 matches assets.json) and labels draw again.

No map labels means no river or lake names: an angler cannot find their water. If a real install can end this way, the
app must refuse it and report it, never show a map without names (W46).

## Work
1. Find out who wrote the stubs: the app's map-assets install (download, unpack, or the copy into the Mapbox folder)
   or the test bed (seeding, `t1585-glyph-restore`, an emulator snapshot). Check the 12-04 install's logs and code paths.
2. If the app can end a real install with a 0-byte or wrong-hash glyph file: make the install check each file against
   assets.json (size + sha256), refuse a bad set, report it, and retry. Test it with a stub set.
3. If only the test bed wrote them: fix the test bed, and add a test-bed check that fails on any 0-byte map asset.
4. Prove on n1_pixel_mapbox (reinstall-only, never erased): labels draw after a fresh install. Cite the run in words.
