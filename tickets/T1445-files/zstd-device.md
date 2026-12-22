# T1445 zstd readers: device steps for the Mac chat (both phones)

Why: the Swift and Kotlin readers are proved on the Mac harness, the pod and the APK build, and the web in Chrome; nothing has
run ON a phone or simulator yet (first draw, a pan, the real .so, R8). Nothing live changes: the zstd archives and a patched
release manifest are SCRATCH files; the data server serves them, the live tiles dir and `data/release` are only read.

## 1. Make the zstd release beside the live one (about 1 minute, all cores; through the heavy lock)
```bash
python3 -m venv $SCRATCH/v && $SCRATCH/v/bin/pip install zstandard pmtiles      # once
scripts/heavy.sh zstd-reencode 20 -- $SCRATCH/v/bin/python app/apps/mobile/modules/tile-server/tools/zstd-local-release.py $SCRATCH/zrel
```
It reads the archives LATEST's manifest names (`data/release/<LATEST>/manifest.json`), not `data/generated/` (after a `--hold-latest` build that is the candidate), and refuses if a sha256 differs from the manifest. Prints the sizes (atlas 136,192,625 -> 122,012,017; basemap 118,462,773 -> 103,161,107). It refuses an OUT inside `data/`.
Never replace the tiles dir; `$SCRATCH/zrel/{tiles,release}` is all it writes. The release is the live LATEST with its tile
sha256/bytes changed and tile patches dropped, so a FRESH install downloads and verifies the zstd archives.

## 2. Serve it (a server: start it directly, never queue it; stop it by its PID afterwards)
```bash
cd app && TILES_DIR=$SCRATCH/zrel/tiles RELEASE_ROOT=$SCRATCH/zrel/release TILE_PORT=39317 pnpm tiles
```
(`TILES_DIR` is new in `tools/serve-tiles.mjs`; `RELEASE_ROOT` and `TILE_PORT` existed.)

## 3. Android emulator (lock = the emulator's: HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job.lock for 5580)
```bash
HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job.lock TESTBED_AVD=n1_pixel TESTBED_LOCAL_PORT=39317 \
  scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh --build --local -- node app/tools/testbed/run.mjs install pan
```
`n1_pixel` takes a fresh install (`install` erases the app); the kept Mapbox AVD refuses it. `--build` makes a release APK with R8
on (the same as every shipped one) and `127.0.0.1:39317` as the data base, `adb reverse`d to this machine (the
release app allows cleartext only to the loopback, T1155; the first run on 10.0.2.2 was refused, 2026-12-18).

## 4. iPhone simulator (kept device n1_iphone_mapbox is only installed over)
```bash
EXPO_PUBLIC_DATA_BASE=http://localhost:39317 scripts/heavy.sh testbed-ios 30 -- bash app/tools/testbed/session-ios.sh --build -- node app/tools/testbed/run-ios.mjs install pan
```
(`install` is a fresh first open on the kept device: it only installs over; if it refuses, use `TESTBED_SIM="iPhone 17"`.)

## The pass line (say each in words in the ticket)
1. The install downloads and VERIFIES both archives (no VerifyError), the map draws the atlas colours and the basemap on first
   open: the same picture as a gzip build (compare with a shot of the staging build at the same view).
2. `pan` passes and its `[pan]` timings are no worse than the gzip baseline's (decode is 1.6-3.7 x faster than gzip on the Mac).
3. The tile server's `stats()` shows `errors` 0 (the scenario report prints it); logcat / the sim log holds no "zstd" or
   "Dictionary mismatch" line.
4. Android: the release APK's lib folder holds `libzstd-jni-1.6.0-2.so` and the R8 release run did not crash at the first tile
   (`UnsatisfiedLinkError` or `NoSuchFieldError` would be a keep-rule gap: rule 12 of `plugins/r8-keep-rules.pro`).
5. OVERLAYS (the phone's JS reads, now through the tile server): on the zstd release, on both phones, route lines (open a route
   map), info marks (the info card's reach line, numbers and access marks) and the corridors (ground and lines) all draw,
   and no read error is reported (the crash log and the sim/logcat hold no "tile server: tile ... answered" line). The same
   views on the gzip build are the picture to compare with.
6. Stop the data server (its PID); delete `$SCRATCH/zrel` when done (it is 230 MB).

## Results (Mac chat, 2026-12-18/19; scratch zstd release from LATEST r-b533cb47afd5, data server :39317)
Android n1_pixel (5584), release APK with R8 at 756b69109 (later commits are ticket-only); iPhone n1_iphone_mapbox, sim build 2adf36a07.
1. First draw. Android: fresh install downloaded and verified both zstd archives, map up 34 s after launch, cold start PASS.
   iPhone: cold start 3/3 map drawn (599, 632, 611 ms), start view PASS, conditions PASS.
2. Pan. Android: round 1 surface p50 16.7 / p95 32.6 / p99 66.8 ms; round 2 p50 16.7 / p95 20.7 / p99 38.1 ms.
   iPhone: JS lag max 18 ms, 0 stalls >50 ms. NOT MEASURED: the gzip baseline (the emulator stayed on mobile data, the app
   never downloaded; no gzip pan figures were ever recorded).
3. Tile server errors 0 in every Android scenario; no "zstd" / "Dictionary mismatch" line in logcat or the sim log.
4. `libzstd-jni-1.6.0-2.so` in the APK (16 KB aligned on every ABI); the R8 run did not crash. The APK also holds
   `libzstd-kmp.so` (731 KB) from another dependency: not checked whether main's APK has it.
5. Overlays. iPhone: the Coquitlam Facts small map draws its route line and the marks 1, 2-3; the Android route map drew on
   12-18. The test bed's info-pan (small map not found by id) and corridors (key rows empty at every step) FAIL the SAME way
   on gzip data with the same APK (2026-12-19), so those failures are not zstd (the test or a main bug: its own ticket).
   Local feeds 404 (gauges, in-season, DFO) are expected on a local data server.
