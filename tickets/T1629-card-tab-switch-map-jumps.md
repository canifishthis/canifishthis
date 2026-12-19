# T1629 — Switching a card's tabs to Facts shows the map in the wrong place, then it jumps and recolours

Status: IN PROGRESS — PR #1090; Mac device run 8 on 58ab83451 (2026-12-18) passes: going in, Facts > Map and x clean on Harrison Lake and Fraser River (tickets/T1629-files/device-runs.md); left: Harrison Lake by hand in the release pass (Dawson 2026-12-18: "Hold for leaving fix"; "A: hold the card (Recommended)")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1629 | Switching a card's tabs to Facts shows the map in the wrong place, then it jumps and recolours | IN PROGRESS | — | Mac: re-run facts-switch on #1090 (leaving fix pushed); work 3 |

Release: this release
Affects: mobile app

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

## Hold the card on x (owner A, 2026-12-19, cloud thread; from the code, not yet seen on a phone)
- × and ‹ from the first frame of a water ask `useFactsWindow.leave` first (`useShellNav` `leaveGate`): the route does not move; the browse map
  under the slot takes the reader's camera and look (the slot shows `FactsWindowCover` meanwhile, as when it opens) and the close fires
  when the restore is drawn, or after `FACTS_RESTORE_WAIT_MS` (reported). The card closes onto a drawn map; no cover after the close.
- Fraser's early "drawn": a full frame of the OLD style with the camera at rest at the new fit counted as whole. Now not whole while the
  map's new style has no full frame (`native/wholeWhy.ts` "look"); the `[whole]` probe line names `why` and the fit key.
- Tests: `T1629.facts-window-cover.test.tsx` (held close), `packages/map/src/native/wholeWhy.test.ts`.
- Device run 4 (hold seen, slot not covered): `leaving` was cleared as the close fired, a render BEFORE the route moved, so the browse map was
  handed the open Facts window again (Facts look, window camera: the zoomed-out frame; then `window back` and two more style swaps after the
  close), and the cover lifted at "drawn" while the close waited a render. Now `leaving` stays until the window is gone (the window stays
  closed for the map), and the slot stays covered while it holds. Test: "× is held" in `T1629.facts-window-cover.test.tsx`.
- Device run 5 (Fraser): the restore was sent in the commit that first showed the cover, so the Facts map in the slot moved before the cover
  was drawn. Now the cover shows first and the restore goes out two animation frames later (`leaving.sent`). Test: "× is held".
- Device run 7 (7b79db051): x fixed; Fraser page shift and Facts>Map jump remain. (a) A stream held no room: `WaterViews` now draws nothing under the
  map's place while the stream's card or facts are read (`streamUnknown`), as a lake's room; no map or a failed read shows the page. (b) A tab switch
  released the slot under the card still in front and the restore went at once: `useFactsWindow` now keeps the window at the Facts camera two frames
  (`hold`), then restores; a close (browse map in front) restores at once. Tests: `T1629.stream-map-room`, "a tab switch releases the slot". Not seen on a phone.

## Owner

- [x] 2026-12-18 — x on a river still flashes the Facts look (~80 ms): A hold the card until the browse map is ready,
  B cover the browse map with its ground, C arm and ticket it → first "B: cover with ground" (dialog), then verbatim
  "wait hold the card is better i think", "maybe?", then the dialog A vs B → "A: hold the card (Recommended)" (Mac chat,
  2026-12-18). Decided: A. The card stays up until the browse map reports the restored view and look, with a cap.

- [x] 2026-12-18 — x on a river still flashes the Facts look (~80 ms): A hold the card until the browse map is ready,
  B cover the browse map with its own ground until then, C arm and ticket it → "B: cover with ground" (Mac chat
  dialog, 2026-12-18).

- [x] 2026-12-18 — #1090 arm as is, hold for a fix of leaving Facts, or drop from 1.1.0 → "Hold for leaving fix" (Mac
  chat dialog, 2026-12-18): #1090 stays unarmed until x and Facts > Map show no Facts-look or in-between frame.

- [x] 2026-12-18 — the cover's look while the Facts map is made ready: A tint with the loading spinner (built), B tint alone, C a quick
  fade once fitted → the 1.0.1 brief Dawson posted 2026-12-18: "The cover look is the ticket's default A, as on Conditions, unless the
  owner says otherwise." (2026-12-18)

## Device runs

The Mac's runs, frame by frame: [T1629-files/device-runs.md](T1629-files/device-runs.md). Last (run 3, f384974c5): the
page shift and Facts > Map clean; x on Harrison Lake clean, x on Fraser River still shows the Facts look ~80 ms.
