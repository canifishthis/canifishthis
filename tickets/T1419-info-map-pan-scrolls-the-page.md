# T1419 — On the water page's Info tab, dragging the small map scrolls the page instead of panning the map

Status: IN PROGRESS — fixed for slow drags on all four cells; a fast (60 ms) flick on Android still scrolls the page: open, owner's pick (see Known gap)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1419 | On the water page's Info tab, dragging the small map scrolls the page instead of panning the map | IN PROGRESS | #625 | fixed for slow drags; fast vertical flick on Android open, owner's pick (native hold, see Known gap) |

Source: owner 2026-12-04: "also on info tab card on 0.11 bapbox version i cant pan the map around because it scrolls
the page". The same thing came as staging report 84eb26b5df349e8a (2026-12-05, iPhone 0.11.0; feedback-log F89; owner
2026-12-08: "it was the pan on small map caused scrolling issue").

## What happens
- Water page → Info → the river's small map (the "How far fish can swim up" card). A one-finger drag on the map moves
  the page's scroll view, so the map cannot be panned.
- Seen on the Mapbox build (T1411 step 1). Not yet known whether the MapLibre build (0.11 on the phones, web) does the
  same. Check both. The Conditions small maps may have it too.

## Lead (unproven)
- The page's vertical ScrollView takes the drag before the native map sees it. `useSwipeShield`
  (`app/packages/ui-native/src/ViewSwipe.tsx:118`) already holds the tab swipe while a finger is on a map. Nothing seems
  to hold the page's vertical scroll.
- Ways to fix it (pick with proof, not by guess):
  - turn off the page's scroll while a finger is on the map (onTouchStart / onTouchEnd);
  - let the map claim the touch on Android (nested scroll);
  - make the card's map pan by one finger and the page scroll outside it, the way other map apps do.

## What done looks like
- One finger on the small map pans it, and pinch zooms it. One finger anywhere else on the page scrolls the page.
  This holds on Android and iOS, with Mapbox and MapLibre (owner rule: UI changes reach both engines).
- The page can still be scrolled past the map with the map on screen (the map is not the full width of a page-tall
  area).
- A test that pins the scroll lock, and a short screen recording or before/after pictures on each phone.
- Mapbox proof only on the rules in T1411 (`n1_pixel_mapbox`, `install -r`, no new monthly users).

## Cause and fix (2026-12-05)
- Reproduced on a CLEAN build of main, Android Mapbox (`n1_pixel_mapbox`, Coquitlam River, Info): a one-finger drag on the
  small map moves the map (84 %) and the PAGE scrolls 361 px with it. Pictures `T1419-files/android-mapbox-before-*.png`,
  run `android-mapbox-before-report.md`. The first MapLibre run (a build that may have held the fix) did not scroll the page.
- Cause: the phone's vertical page ScrollView takes a vertical drag from a map inside it; nothing held the page. The sideways
  tab swipe was held already (`useSwipeShield`), the page scroll was not. The browser is covered by `touch-action: none`.
- Pick: turn the page's scroll off while a finger is on the map (the first way listed). One decision for both engines and
  both phones (RN `scrollEnabled`), no native code in either engine's view, and the page still scrolls from anywhere else.
  "The map claims the touch" is native code per engine; not needed.
- Fix: `PageScroll` (`.native` / `.web` / `.d.ts`, AGENTS 34a) wraps a page's ScrollView; `MiniMap` calls
  `usePageScrollHold`: a finger on the map holds the scroll, the last finger up (captured at the ScrollView, never stuck)
  lets it go. Used by the water Info tab, both Conditions scrolls (route map, donor map), the add-spot page, the spot page.
- Test `PageScroll.native.test.tsx` pins the hold, the release on the last finger (a pinch), on cancel, and that these pages
  use `PageScroll`. Mutation-checked: no hold in MiniMap, release on the first finger, never locking, a plain ScrollView back.
- After the fix, Android Mapbox: one finger on the map, map 71 % changed, page moved 0 px; a gutter drag scrolls the page
  324 px and the map pans again (`android-mapbox-after-*.png`).
- After the fix (clean build, stamp not dirty), one finger on the map pans it and the page does not move, a drag on the card
  under or beside the map scrolls the page, and the map pans again after: Android MapLibre (`n1_pixel`) map 75 %, page
  0 px, page scrolled 314 px; iOS MapLibre (simulator) map 80 %, page 0 pt, scrolled 313 pt; iOS Mapbox (`n1_iphone_mapbox`)
  map 75 %, page 0 pt, scrolled 314 pt. Pictures `android-maplibre-after-*`, `ios-maplibre-after-*`, `ios-mapbox-after-*`.
- Not reproduced before the fix on MapLibre Android (the one MapLibre run before the fix was a possibly contaminated build) and
  not run before the fix on iOS: the bug is proven on Android Mapbox only; the other cells are proven as "works after".
- A pinch was NOT proven on a device (the touches were sent, the held map showed no zoom: `lockTo`); the two-finger hold is
  proven by the unit test only.

## Known gap (2026-12-05, found by the review's fast-drag check)
- What happens: on Android a fast (about 60 ms) flick that starts on the small map can still scroll the page: the ScrollView
  takes the touch natively (touch slop on the UI thread) before JavaScript can hold it. Android Mapbox, clean build, 60 ms
  flicks: straight up and diagonal flicks moved the page (the map left the screen, or 357 px) in the runs; a sideways flick held.
  The 500 ms drag, the gutter drag and two fingers are held. Pictures `android-mapbox-fast-flick-*.png`, report
  `android-mapbox-final-report.md`. The run is not steady: the same diagonal flick held 0 px in one run and scrolled in the next.
- iOS Mapbox (`n1_iphone_mapbox`): all four 60 ms flicks held (page 0 points, map 73 % changed): `ios-mapbox-final-report.md`.
  iOS MapLibre was not re-run with the flick step (the simulator was in use by another lane); it passed the slow steps.
- Tried and failed: gesture-handler's ScrollView plus a `Native` gesture with `disallowInterruption` on a wrapper View around
  the map: the page scrolled 362 px even on the slow 500 ms drag (the Native gesture never activates on a plain wrapper View).
- Options left, the owner's call: (a) native `requestDisallowInterceptTouchEvent` per engine (a patch to @rnmapbox/maps and
  maplibre-react-native, or a small native wrapper view); (c) gesture-handler's Native gesture on the engine's own map view
  inside `native/*/View.tsx`.
- A pinch was not proven on a device (see above); the unit tests pin the hold and its releases (map unmount, app leaving the foreground).

## Owner
- [x] 2026-12-05 — the Android Mapbox quick vertical flick still scrolls the page (Known gap): native fix per engine,
  the touch library on the engine's own map view, or leave it → "Leave it". The partial fix stays as merged (#625).
