# T1322 — The map lags when panning
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1322 | The map lags when panning | OPEN | — | after 0.10.0: measure on a phone first; the fix may be the map engine decision; plus T401 (merged) |

Owner 2026-11-29 (Play Internal build 45, his phone): "laggy map when panning but that might be fixable by the mailbox switch?" ("mailbox" read as Mapbox by the planning chat.)
Work: 1. measure before anything: frames while panning on a mid phone and on his, on Rules, Conditions and Info, at three zooms; what costs (layer count, the colour expressions, labels, tile size, the depth bands). 2. cheap fixes in today's engine if the measurement names one. 3. feed the numbers into the Mapbox decision (owner 2026-11-28: decided right after 0.10.0); if the engine changes, this ticket is the before / after measure.
Acceptance: a recorded pan benchmark (device, build, frames) kept with the ticket; panning holds the target the owner sets from the first measurement.
Depends: the map engine decision (T1154 line). Size: M. Owner: sets the target. Default: n/a.

## Owner

- [ ] 2026-11-08 — Phone A/B of the pan-edge pop-in, option 3 (the run-to-run noise showed no win, so the default is kept; see Work): say if you want option 3 on your phone. (from T401)

## Merged in 2026-12-04 (T1412)

### T401 — Streams pop in at the screen edges while panning (phone) (from T401-pan-edge-pop-in.md)
Status was PARTIAL (owner 2026-11-09 on build 24: creeks still pop during the glide, "minor and not too bad but noticeable. not urgent but we could improve"). Commits: c1c838f58 deb635819 29b1e561b.
Source: owner 2026-11-04, 0.5.0 Play internal: "panning doesn't load enough of a buffer of streams outside the view"; 2026-11-09 on build 24 as above.
Cause: MapLibre Native loads only the tiles covering the viewport; its only prefetch is parent tiles
(`prefetchZoomDelta`, default 4). The parent tile drawn while a new one loads holds only the bigger streams
(`MAGNITUDE_LADDER`: a magnitude-5 creek starts at z12), so the small streams appear when the real tile lands. The
atlas's tippecanoe `--buffer` would NOT fix this (it clips at tile edges, it does not load neighbours). At rest the edge
strip is 0 % missing (2026-11-05, test bed `edge`).
Built: pan probe reads per-frame fully/partially rendered (c1c838f58); normal emulator ~5 % of moving frames lack a
tile, stressed (2 efficiency cores) 20-36 %. T420 tile-event fix (deb635819): Coquitlam z13 26.4 -> 16.1 % (circling),
22.6 -> 17.6 % (travelling); Fraser Valley z11 9.9 -> 14.9 %, 22.6 -> 19.4 % (noise a few points). Option 2, prefetch
zoom delta (29b1e561b): binding patch's `prefetchZoomDelta` prop (Android, `MLRNMapView.applyPrefetchZoomDelta` ->
`MapLibreMap.setPrefetchZoomDelta`, android-v13.6.1; -1 = MapLibre's own 4); `Map.native.tsx` passes
`PREFETCH_ZOOM_DELTA = -1` (unchanged); iOS has only `prefetchesTiles` (on/off). Deltas 2 and 3 vs 4 (3 runs each,
`app/tools/testbed/out/runs/t401-*`): within noise (+-10 points missing, +-35 ms p50), not shipped. Build 22 (2026-11-08)
carries the lean AAR, the binding patch, prefetch -1.
Left (owner: not urgent):
- Option 3, render margin: the native map view drawn larger than the screen (tiles beyond the edge load early); costs GPU/memory.
- If the owner still sees bare streams on the Pixel 9: a delta-2 APK side by side (the emulator cannot judge placeholder
  richness); or MapLibre's PER-SOURCE delta (`Source.setPrefetchZoomDelta`, not exposed) for the streams source alone.
- Same measure as this ticket's pan benchmark: record frames while panning; if the engine changes (Mapbox decision), this
  is part of the before / after. Depends: T312 (map feel). Size S-M.
Owner line open, moved to the Owner block above (from T401).
