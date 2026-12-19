# T1629 — Switching a card's tabs to Facts shows the map in the wrong place, then it jumps and recolours

Status: IN PROGRESS — PR #1090; Mac device run 2026-12-18: going in fixed, leaving (x, Map) still flashed; the leaving fix is pushed (2026-12-19, not yet seen on a phone); left (Mac): facts-switch again on the PR's head (Dawson 2026-12-18: "Hold for leaving fix")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1629 | Switching a card's tabs to Facts shows the map in the wrong place, then it jumps and recolours | IN PROGRESS | — | Mac: re-run facts-switch on #1090 (leaving fix pushed); work 3 |

Source: owner 2026-12-17 (phone, Harrison Lake card on Facts; screenshot in the thread), verbatim: "Also switching
tabs in the card between options like facts and map causes a big very fast fast where map loads in then uu jumps.
Just feels unprofessional. Add this as ticket for 1.0.1" and "Also in it the map you can see recolors too...
Conditions doesn't do it because it has loading". (Read: "a big very fast flash".)

## What happens (read from the code 2026-12-17, not yet seen on a phone)

On a phone a card opened over the kept browse map draws its Facts map as a window onto that map (T1506,
`shell/factsWindow.ts`). Opening Facts runs in steps, each a frame or more apart:

1. The slot claims the window on its first layout (`useFactsWindowSlot`, `store.claim()` in a layout effect): the page
   turns see-through at once, so the browse map shows through at the reader's old camera and in its old look.
2. `onLayout` → `measureInWindow` (async) → `store.set(spec)`.
3. The Shell's `useFactsWindow` effect → a second `measureInWindow` (async) → `setWin` → `BrowseHost` sends the fit
   (`instant: true`) and the Facts look (`look`: Depth modes, this water lit, others grey, T1570).

Between 1 and 3 the reader sees the wrong map for a moment; then it jumps to the lake and recolours. Leaving Facts does
the same in reverse (`facts-back` restore). Conditions has no window: it shows `LoadingState` until its pane is ready,
so it never shows a half-made map.

## Work

1. Measure first (AGENTS 42) on `n1_pixel_b` with the open probe (`facts-open` scenario): the time from `slot claimed`
   to `window fit` and to `window idle`, switching Rules → Facts, Map → Facts and Facts → Map on a lake and a stream.
2. Never show the browse map before it is at the Facts fit and in the Facts look: the slot stays covered (its own
   ground) from the claim until the browse map has drawn a frame at the fit, then shows it. A fit that never comes
   shows the card's own map or an error, never a bare cover (W46).
3. Cut the steps where it is safe: one measure instead of two, the fit and the look sent in the same frame.
4. Leaving Facts: the restore to the reader's camera is not seen either (the window closes covered, or the map is put
   back while it is hidden).
5. UI (AGENTS 34c/34d, ui-change skill): what the covered slot looks like is the owner's pick. Options to shoot: A plain
   tint as `info-depth-map-space` with the loading words (as Conditions); B plain tint, no words (short waits); C a quick
   fade in once fitted. Default to build with: A.

## Acceptance

- A test where the window's slot stays covered until the fit is drawn, and fails without the change.
- The probe numbers before and after, and a frame-by-frame capture on the phone: no frame shows the map at the old
  camera or in the old look, going in or coming back.
- The owner checks Harrison Lake on his phone (the Mac's release pass).

## Done (2026-12-18, cloud thread, PR #1090; read from the code, not yet seen on a phone)

- Work item 2: the slot draws `FactsWindowCover` (look A: the tint and the loading spinner, as Conditions) from its claim until the browse
  map says the window's fit is drawn whole (`MapProps.onDrawn`, handed by `BrowseHost` only while the window is open: the camera at rest
  at the fit and this water lit). `store.reveal(key)` lifts it, for the water asked now only; each opening of the window is a new fit key
  (a quick Facts > Rules > Facts never takes the last draw). A fit not drawn within `FACTS_WINDOW_WAIT_MS` (4 s) gives the window up,
  reported (`mapError`, W46), and the card draws its own map.
- Work item 4 (leaving Facts), ported from the Mac lane's cut-off branch `chore/T1629-mac-reference` (reference only, never merged):
  the window counts as open only while the slot stands (`useFactsWindowOpen`, the Shell's `winOpen`), and only the Facts view's frame is
  see-through, so the view after Facts has its ground in the same commit.
- The test bed's `facts-switch` scenario and `facts-switch-frames.py` (also from that branch): every tab switch recorded and cut into
  frame strips, with the window's probe steps.
- Tests: `T1629.facts-window-cover.test.tsx`.

- Leaving fix (2026-12-18, after the Mac run; from the code, not seen on a phone): the close is derived in the commit the slot goes
  (`useFactsWindow` returns the restore as soon as the claim is released: the reader's camera, no marks, look or lock; before, the effect
  handed it one render later and x showed the browse map in the Facts look at the window's camera for that render; same key, so the map is
  sent it once). Tests: `T1629.facts-window-cover.test.tsx` "leaving Facts shows the reader's camera and look in the very commit the slot
  goes". NOT located: the Facts > Map in-between frames (the Map tab's own ground); the Mac run must say whether they remain.
- Page shift (owner 2026-12-18: "you see the oage load then map comes in after and moves page"): the map's room (`info-depth-map-space`) was
  held for a charted lake only; an uncharted lake with access marks (Harrison Lake) drew the page without it, then the map pushed the tiles
  down. It is now held for every lake that gets the pinned map (`lakeMap`). Streams still have none (their map is known only once read).
  Test: `T1297.info-tab.test.tsx` "an UNCHARTED lake with access marks holds the map's room".

Not done: work 3 (one measure instead of two). Unknown until a phone run: whether `onDrawn` waits for the Depth look's new style (the
recolour) as well as the fit; if a frame shows the old colours, the reveal must also wait for the look (`onLookDrawn`).

## The leaving cover (2026-12-19, cloud thread, PR #1090; read from the code, not yet seen on a phone)

Read of the device run: a phone's map is a Mapbox surface, and a hidden parent (`opacity: 0`) does not hide it everywhere; a new map's
surface is see-through until its first frame. So:
- Facts > x: the browse map came to the front still at the lake and in the Facts look. The close derived in the slot's commit (above)
  sends the restore at once, but the map still draws it a frame or more later. Now the Shell also covers it (`FactsWindowCover`, look A) from the commit the slot goes until the restore `facts-back:<n>` is drawn whole
  (`useFactsWindow` `restoring`, lifted by the browse map's `onDrawn`). Not drawn within `FACTS_RESTORE_WAIT_MS` (4 s, counted only while
  the map is in front) is reported (`mapError`) and the map shown.
- Facts > Map: the water map's new surface showed the browse map under it. Now on a phone (`waterMapCoverOn`) the Map view covers its
  map until its first whole draw (`shell/drawnCover.ts`), with the pane hold's `onDrawn`; a step's glide later is never covered; 4 s,
  reported. The web is as before.
- Not known: the second jump after x (20 km, then 10 km). If the strips still show it after the cover lifts, it is a later fit (the
  shell's own subject) and needs the device's fit log.

Tests: `T1629.facts-window-cover.test.tsx` (leaving and drawn-cover blocks).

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

## Owner

- [x] 2026-12-18 — #1090 arm as is, hold for a fix of leaving Facts, or drop from 1.1.0 → "Hold for leaving fix" (Mac
  chat dialog, 2026-12-18): #1090 stays unarmed until x and Facts > Map show no Facts-look or in-between frame.

- [x] 2026-12-18 — the cover's look while the Facts map is made ready: A tint with the loading spinner (built), B tint alone, C a quick
  fade once fitted → the 1.0.1 brief Dawson posted 2026-12-18: "The cover look is the ticket's default A, as on Conditions, unless the
  owner says otherwise." (2026-12-18)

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
  Test: `T1297.info-tab.test.tsx` "an UNCHARTED lake with access marks holds the map's room" (also asserts no tiles under it).
- x and Facts > Map: NOT fixed. The strips fit the Mac's read: the React state is right, the native Mapbox view shows its last frame (the Facts
  camera and look) until its camera/style call lands (~70-100 ms). Only a cover or a held old screen hides that, and either is a look/feel choice
  (AGENTS 34d), so none is built. Options: A the card stays up until the browse map reports the restored camera and look (x about 100 ms slower,
  no new look); B the browse map is covered by its own ground until then; C leave as is. Facts > Map: which view draws the Facts camera with
  launch icons is not found in the code (the Map tab's own map or the kept browse map); a log line `[map] mount/style/camera` per map id with
  the view's testID in the `facts-switch` run would settle it.
