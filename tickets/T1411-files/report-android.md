# Android proof run (batch 4), 2026-12-08 — written by the first chat from the lane's report

Build 6decf7a74 (map pictures from 3d23df35b). Pictures: /private/tmp/claude-502/s/090537757410/scratchpad/phone-android/
(85 jpg; scratch, copy what the PR needs).

## MAIN: the keyed tiles were NOT tested
No release names atlas 58f9ee22e5725ed1.06ae56442ec6: LATEST is r-cb33c6f1a341 (old tiles d1d41f99e934f3a1.2fec32703b09),
CANDIDATE r-b2770f72b495; staging has no tiles folder for it. The phone draws only what a manifest names (env.ts
endpointsFor). To test: a local data build `pipeline build --hold-latest` (~50 min, via heavy.sh), then
`RELEASE=<id> pnpm tiles` and the testbed's `session.sh --local`; or a staging release (`pipeline release --staging`,
allowed: staging only). `pipeline build --status` in wt-b012-4-phone says "atlas NEEDS REBUILDING — 15 reasons" (check
whether that is just the phone worktree's data). So T1439 same place, T1446 keyed taps and keyed regs/Runs pairing are
UNPROVEN on a phone; this is batch 4's main open proof (batch 6's data build will make such a release anyway).

## Passed on today's release (old tiles)
- T1439 map draws at the six spots z11-z16, no gaps (old tiles only).
- Offline: airplane, cold start, pan z13, tap -> rules page. Notes: the "Offline..." banner covers the Today chip; offline
  the water page has no Map tab (by design?); a tap on an orange line gave "Unnamed stream · Region 2" (maybe a neighbour).
- T1427 on Furry Creek: swipes, the mini-map pans, drift scroll keeps the tab, Map-view pan never switches, edge-back,
  spot-pin tap after a zoom-out opens the spot. Testbed spot-tap scenario: 3 pass / 5 fail — an old spot "Lindell Beach"
  at the same Cultus GPS point groups into a "2" mark (tap opens the Spots list); spot B not saved in 15 s.
- LOOKS WRONG: the spot group mark and Parking "P" draw ~11 dp with a cut glyph (T1427-7b-spot-marks-zoomed-crop.jpg).
- T1458 on fresh n1_pixel_b: units step, Imperial, Vedder "50 cm (20 in)", Cultus "Deepest 131 ft", one Units row.
  Scale bar stays km (known).
- Step 5: T1075 pass; T1407 pass BUT the kokanee sheet's "How this was decided" still ends "So: 10 a day here, for all of
  Regions 4 and 7A together." — the claim T1407 found false (T1407-kinbasket-kokanee-sheet.jpg); T1292 pass; T1380 pass.
- T1446 taps (old tiles): Schkam Creek, Fraser (Landstrom Bar), Coquihalla open the tapped water, colours match.
- Runs tab paints on 6decf7a74 (old tiles).

## Devices
n1_pixel_mapbox: 6decf7a74 installed over, test spot deleted, powered off. n1_pixel_b: fresh install, Imperial, off.
wt-b012-4-phone at 6decf7a74, no commits.
