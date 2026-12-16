# T1598 — A phone never keeps 0-byte map font files

Status: DONE — 93c80907e (#1020): the install reads each placed map asset back and refuses a 0-byte or short file; not done: a launch-time read-back and the device check (the next rc's new map-assets folder holds no 0-byte file), the release chat's rc check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1598 | A phone never keeps 0-byte map font files | OPEN | — | Claude: read back each placed map asset (step 2), a later rc; rc.6: no 0-byte file in the new map-assets folder |
| T1598 | A phone never keeps 0-byte map font files | DONE | 93c80907e | — (device check: the release chat's rc check) |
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

## Finding (rc.6 release chat C7, 2026-12-15; my notes, not proven by a repro)
- The app's install cannot place a wrong file from the network: `installAssets` / `unpackAssets`
  (`app/packages/data/src/release/assets.ts`) hold `assets.json` to the manifest and every file to its sha256 before
  `place`. The one known way it wrote 0-byte files, the unawaited expo-file-system `write` (T446), was fixed 2026-11-06.
- The stubs match the test bed's emulator stop of that day. `app/tools/testbed/lib/emu-stop.sh` (T1450, 2026-12-06)
  records that a bare `adb emu kill` soon after an install on the kept n1_pixel_mapbox lost writes "twice
  (2026-12-04, 2026-12-06)": the guest's disk cache is flushed only on a clean power-off. Files created but not flushed
  come back as names with 0 bytes, which is what 768 files stamped 12-04 07:33 look like. Since T1450 the test bed
  syncs and powers off cleanly before any kill.
- What stays open (step 2): the app never reads a placed file back, so a phone that loses power seconds after an
  install could keep stubs the same way. Rare on a real phone; not an rc.6 blocker. Fix: check each placed file's size
  (or sha) once after the install and at launch, refuse and report a bad set, fetch again.
- rc.6 check: the rc's update brings a new `map-assets-<n>` folder to n1_pixel_mapbox; it must hold no 0-byte file.

## Result (2026-12-16, lane B of 1.0.1; my notes)
- Cause: the test bed's bare emulator kill (T1450 fixed it); the app's install could not place a wrong file from the network.
- Step 2 built: `place` in `assets.ts` reads each file back after the rename (size + sha256). A 0-byte or short file is
  removed and refused with a VerifyError naming it; the install retries it, then fails. Both install paths (`installAssets`,
  `unpackAssets`) place through it; a stub already on disk fails `hasSha`, so the next install fetches it again. Two tests
  with a disk that loses the bytes (`assets.test.ts`).
- No fast-fail step added: the loss was a device disk event, not something the repo's files show early (AGENTS 20a).
- Not done: the same read-back at launch; the device proof (step 4, rc.6+).

