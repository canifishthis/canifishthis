# T1589 speed report: atlas top zoom z11 (built from today's z12) vs today

Measured 2026-12-14/15 by the T1588/T1589 speed lane. Nothing shipped changed. Emulator and simulator run on the Mac's CPU
while other lanes ran jobs on the same Mac (load was 2-9 per core): the numbers are RELATIVE, before and after from the SAME
device and run, never a phone's speed. Gate in the ticket: "10 % margin or the owner decides".

## The side build (rule 17: the live atlas was not touched)
`side-build-z11.sh`: today's atlas z0-10 kept; z11 rebuilt per layer from today's z12 tiles (`tippecanoe-decode` z12, retile
at z11 with `--full-detail=12`, the same 3.1 m grid, no simplification, no feature or size limit); `region`, `basin`,
`lake_name` (they stop at z11 or below) keep today's z11; the archive's tile_keys / tile_version metadata copied over.
The build took about 1 minute.
| | tiles z11 + z12 | whole atlas |
|---|---|---|
| today | 131.0 MB (z11 18.0 + z12 113.0) | 144.4 MB (137.8 MiB) |
| side build, top z11 | 117.1 MB | 130.5 MB (124.5 MiB), -13.9 MB (-9.6 %) |
The ticket estimates -33 MB. This build measures -13.9 MB because the z12 pieces of one feature stay separate pieces in the z11
tile (not re-joined by id) and keep their buffer. Re-joining them is the build lane's work; its size is not measured here.
Content check (one Fraser Valley tile, z11/329/701): today's z11 holds 39 stream features, the side build 376 (z12 has every
stream; z11 today is thinned); today's z11 holds `under_lake` (12 features), z12 has none there, so the side build LOST it at z11
(the ticket's "new z12 marker like `lt`" must carry such z11-only features). Not checked province-wide.

## Device runs
Same installed app (0.12.0 pan-probe test-bed build), the atlas file swapped under it (device's own atlas == `data/generated`
atlas byte for byte; confirmed with cmp), 3 spots (Fraser Valley -122.05,49.25; Tofino coast -125.8,49.17; Lac la Hache
-121.6,51.8) x 4 zooms. Per sample: app force-stopped, cold start, camera link jump, FIRST DRAW = the jump to the first full
frame at rest (`[camlink]` log time to `[drawn]`), then 8 swipes. Order today, a4, a4, today (ABBA); n = 6 per cell.
`draw-android.mjs`, `draw-ios.mjs`, `draw-analyze.py`; raw per-sample rows are in the lane's scratch.

### Android (n1_pixel_mapbox emulator, 60 Hz, SurfaceFlinger frames of the map surface)
| zoom | variant | first draw ms (median) | p50 / p95 / p99 frame ms | frames >20 ms % | >50 ms % |
|---|---|---|---|---|---|
| z10 (control, same tiles) | today | 512 | 16.7 / 20.3 / 34.1 | 6.9 | 0.46 |
| z10 | a4 | 466 | 16.7 / 24.0 / 38.9 | 7.9 | 0.61 |
| z11 | today | 458 | 16.7 / 24.5 / 42.4 | 9.1 | 1.20 |
| z11 | a4 | 732 | 16.7 / 20.0 / 41.9 | 6.3 | 1.26 |
| z12 | today | 553 | 16.7 / 30.6 / 51.6 | 11.4 | 1.09 |
| z12 | a4 | 454 | 16.7 / 19.9 / 29.1 | 4.9 | 0.18 |
| z14 | today | 456 | 16.8 / 21.1 / 33.4 | 8.2 | 0.43 |
| z14 | a4 | 476 | 16.7 / 20.0 / 30.5 | 7.4 | 0.67 |
a4 / today, first draw: z11 1.60x, z12 0.82x, z14 1.04x. Pan: p95 frame z11 0.81x, z12 0.65x, z14 0.95x.
The z10 control (identical tiles in both) moved 0.91x on first draw and 1.18x on p95: the noise floor is about +-20 %.

### iOS (n1_iphone_mapbox simulator, Mac GPU; frames counted from the map's own events, not native intervals)
| zoom | variant | first draw ms | frames per busy second | n |
|---|---|---|---|---|
| z11 | today | 639 | 53.8 | 3 |
| z11 | a4 | 638 | 54.0 | 3 |
| z12 | today / a4 | 634 / 639 | 56.3 / 52.9 | 3 / 2 |
| z14 | today / a4 | 633 / 636 | 52.8 / 49.3 | 3 / 2 |
The iOS first draw sits on a floor of about 0.63 s in every cell (T1324 saw the same), so it cannot show a difference. The pan
frame rate is 0-7 % lower at z12 / z14 (a4 / today 0.94x, 0.93x), equal at z11.
This run is thin: ONE visit per variant (not ABBA) and n = 2-3 per cell. The Maestro swipe driver hung on the simulator in the
second a4 visit (flows timed out at 123 s) and the coordinator's release hold stopped the run; 11 of the 12 a4 cells and all
12 today cells completed, the rest were dropped. No order-effect control on iOS.

## Against the gate (10 %)
- Android z11 first draw: a4 is 1.60x today: FAILS the 10 % margin (median 458 -> 732 ms). It is noisy (per-spot cells 400-875 ms
  in both variants; the Fraser Valley cells are about equal, the coast and lake cells carry the gap) but the median over a balanced
  order is clearly higher, and the control's noise (+-20 %) does not cover +60 %.
- Android pan, z11 and above: not worse (p95 frame 0.65-0.95x); z12 first draw faster (0.82x; a z11 tile overzoomed once).
- iOS: first draw and z11 pan equal; z12-z14 pan fps 6-7 % lower, inside 10 %, on thin data.
- Verdict: pan passes, first draw at the z11 view fails on Android (+60 %); iOS shows nothing. Owner decides, as the ticket says.

## Not verified
Real phones; the size of a re-joined z11 (the estimate -33 MB vs measured -13.9 MB for this build); the missing z11-only
features (`under_lake`) province-wide; the style's `lt`-style markers (the app ran today's style on the new archive); colouring by
feature id on the new tiles (not looked at); memory; the 2048 grid variant; iOS repeat visits; the combination with T1585/T1587.
