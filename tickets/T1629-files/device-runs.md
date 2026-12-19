# T1629 — the Mac's device runs (facts-switch, frame by frame)

Moved from the ticket to keep it under its line budget.

## The Mac's device check (Harrison Lake, frame by frame)

On the PR's head, a test-bed build (`--build` once), the kept emulator `n1_pixel_mapbox` on 5580:

    scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh --build -- \
      env FACTS_LABEL=pr1090 node app/tools/testbed/run.mjs facts-switch

or the second lane: `HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job-4.lock TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584
TESTBED_MAPBOX_AVD=n1_pixel_b` in front of the same command. Waters: Harrison Lake and Fraser River (the scenario's default
`FACTS_WATERS`); switches Rules > Facts, Facts > Map, Map > Facts, Facts > Rules, twice, then Facts and ×.

Pass: in every strip `T1629-pr1090-harrison-lake-<n>-<from>-<to>.png`, no frame shows the browse map at the reader's old camera or in
the old look, going in (only the cover, then the lake fitted in the Depth look) or coming back (the next view's ground or the cover at once;
after ×, the cover, then the reader's camera in the map's own look). The step lines give `slot claimed` to `window fit` to `window idle`; a `window gave up` line is a fail. Run once with
`FACTS_LABEL=main` on origin/main for the before strips. Then Harrison Lake by hand on a phone (the release pass).

Depends: T1506 (the window). Size: M.

## Device run (Mac, 2026-12-18): going in fixed, coming back not; NOT armed
`facts-switch` on 5584 `n1_pixel_b`, FACTS_LABEL=pr1090 on 91d74b5e9 and FACTS_LABEL=main on origin/main 337bc4182 (the
scenario files applied uncommitted). Both 1/1, no `window gave up`. Into Facts, window fit / idle: pr1090 Harrison
34-40 / 543-641 ms, Fraser 35-46 / 281-347 ms; main Harrison 27-31 / 573-892 ms, Fraser 34-39 / 292-349 ms.
- Rules > Facts (going in): main shows the browse map at the old camera in the regs look, then the recolour (+83 ms);
  pr1090 shows only the cover, then the lake fitted in the Depth look. Fixed.
- Facts > x: pr1090 and main the same: a frame of the browse map zoomed in, in the Facts look (launch icons), then the
  camera jumps twice (20 km, then 10 km). Pass line "after x, the reader's camera" not met.
- Facts > Map: in-between frames on both (pr1090 +179/+227 ms a zoomed-in camera, launch icons then the regs fill).
Strips stay on the Mac (no proof pictures in git); the owner has them in chat. Left: his call, then work 3.

## Device run 2 (Mac, 2026-12-18, on aa75e8509): none of the three fixed; NOT armed
`facts-switch` on 5584 `n1_pixel_b`, FACTS_LABEL=pr1090, build aa75e8509 clean (Maps SDK 11.33.0), 1/1, no `window
gave up`; fast-fail passed (125 s). Frame strips read by hand:
- Facts > x: Harrison Lake +35 ms the browse map zoomed in, in the Facts look (launch icons, no lake colour), then
  +102 ms 20 km, +569 ms 10 km. Fraser River +109 ms the Facts river line with its numbered dams on the browse map,
  then the colours replace it. Same as run 1: the restore still lands after a frame of the old camera and look.
- Facts > Map: Harrison Lake +102 / +152 ms the Map tab's map at the Facts camera with launch icons, +169 ms blank,
  then the zoom out and the lake (+1318 ms).
- The Facts page shift: Harrison Lake +33 ms the tiles drawn with no map room, +66 ms the room opens and pushes them
  down. Not fixed on the device, though the unit test passes.

## Device run 2 follow-up (cloud, 2026-12-19; from the code and the strips)
- Page shift: the room existed from +33 ms but at a guessed height (`DEPTH_MAP_HEIGHT`; the lake's own height comes with its box), and the tiles
  drawn under it moved down at +66 ms. Now nothing is drawn under the room (or while the water's sheet is not in) until its height is known.
  Test: `T1297.info-tab.test.tsx` "an UNCHARTED lake with access marks holds the map's room".
- x and Facts > Map: NOT fixed. The strips fit the Mac's read: the React state is right, the native Mapbox view shows its last frame (the Facts
  camera and look) until its camera/style call lands (~70-100 ms). Only a cover or a held old screen hides that, and either is a look/feel choice
  (AGENTS 34d), so none is built. Options: A the card stays up until the browse map reports the restored camera and look (x about 100 ms slower, no new look); B the browse map is covered by its own ground until then; C leave as is. Facts > Map: which view draws the Facts camera with
  launch icons is not found in the code (the Map tab's own map or the kept browse map); a log line `[map] mount/style/camera` per map id with
  the view's testID in the `facts-switch` run would settle it.

## Device run 3 (Mac, 2026-12-18, on f384974c5): page shift and Facts > Map clean; x on a river still flashes
`facts-switch` on 5584 `n1_pixel_b`, FACTS_LABEL=pr1090, build f384974c5 clean, 1/1, no `window gave up`; fast-fail
passed (131 s). Read by hand:
- The Facts page shift: gone (Harrison Lake +16 ms the header only, +81 ms the tiles in their last place).
- Facts > Map: clean in all three strips read (Harrison rounds 1 and 2, Fraser round 1): the plain ground, then the map.
- x on Harrison Lake: clean (+19 ms the plain ground, +819 ms the browse map at its own view, no jump).
- x on Fraser River: +92 ms the browse map in the Facts look (the river line, numbered dams), +174 ms the recolour.
One run: "clean" may be timing luck.

## Device run 4 (Mac, 2026-12-18, on 85459f01a, A: hold the card): Facts > Map clean; x held, but the slot shows the map change
`facts-switch` on 5580 `n1_pixel_mapbox`, FACTS_LABEL=pr1090, build 85459f01a clean, 1/1, no `window gave up`; fast-fail
passed (159 s). Read by hand:
- Facts > Map: clean (Fraser: the plain ground, then the map).
- x Harrison Lake: the card is held ~0.7 s, but its map slot is not covered: +26 ms ground, +558 ms the browse map in
  the regs look inside the slot, +609 ms one frame zoomed out in the Facts look (pink outline), +642 ms back; the card
  closes at +693 ms onto the right map.
- x Fraser River: the same: +558 ms the regs look in the slot, +659 ms zoomed out with the Facts route in red, +691 ms
  back; closes at +741 ms onto the right map.
- App log (Fraser close): `[whole] why:"look"` x3, then `[whole] why:"whole"` fit `facts-back:13` at 59.990, `leave
  fired` at 00.004; AFTER it: `compose why … look kept` + `style handed` twice (00.006/00.029, 00.061/00.072),
  `window back` at 00.060, `style loaded` 00.214. NOT armed.

## Device run 5 (Mac, 2026-12-18, on 16e7b0fb7): all clean but one frame pair on a river's x
`facts-switch` on 5580, build 16e7b0fb7 clean, 1/1, no `window gave up`; fast-fail passed (196 s).
- Page shift: gone (Harrison +16 ms header, +49 ms the tiles in place). Facts > Map: clean.
- x Harrison: clean (+31 ms the slot covered, +580 ms the browse map at the reader's view, nothing after).
- x Fraser: +62 ms the Facts map inside the slot moves (zooms in, pans) before the cover at +96 ms; closes onto the
  right map at +630 ms. The restore's camera is sent before the cover is drawn.
- Log: `[whole] why:"whole"` 53.710, `leave fired` 53.724, `window back` 53.737; no `style handed` after the leave.

## Device run 7 (Mac, 2026-12-18, on 7b79db051): x fixed; Fraser page shift and Facts>Map jump remain
Harrison Lake clean everywhere. Fraser River Rules > Facts: +34 ms tiles with no map room, +94 to +116 ms the pinned map pushes them down.
Fraser Facts > Map: +66 to +79 ms the slot's map jumps to the browse camera (Quesnel, Kinbasket) under the Facts page, +100 to +112 ms the Map tab.

## Device run 8 (Mac, 2026-12-18, on 58ab83451): PASS
Harrison Lake and Fraser River, 2 rounds each, Rules/Facts/Map then x (out runs/2026-12-19T03-38-47).
- Rules > Facts: the map room stands from the first drawn frame (+65 ms Fraser, +49 ms Harrison); nothing under it moves.
- Facts > Map: no frame of the Facts map moving; the Map tab comes in on its ground, then its map (+1.4 s to +1.6 s).
  Fraser's first Facts > Map drew its map only after about 5 s (ground and a spinner until then); the second drew at +1.6 s.
- x: the card holds on its ground, then the browse map at the reader's view (Fraser +1190 ms, Harrison +648 ms).
