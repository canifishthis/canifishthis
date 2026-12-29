# T726 — iOS: safe areas, Dynamic Island, portrait lock, dark/light, Dynamic Type, VoiceOver (IOS-9)

Status: OPEN (1.0.1 batch B8 done: portrait lock merged #1066, two sim walks; the rest left below) — stopped 2026-11-22 by lane L8: simulator shots on four iPhones, large text and a VoiceOver walk (M). The two code findings in Results are already fixed: the ↗ emoji tile (T723 item 7, `textPresentation.ts`) and the photo viewer's top inset (T815). Into 1.0.1 (owner 2026-12-15, T1599: small leftovers, "split").

Holds the iOS polish family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T726 | iOS: safe areas, Dynamic Island, portrait lock, dark/light, Dynamic Type, VoiceOver (IOS-9) | OPEN — 1.0.1 | — | 1.0.1: simulator shots on four iPhones, large text and a VoiceOver walk; plus T721, T723 (merged) |

Release: next release
Affects: mobile app

Source: owner 2026-11-14, verbatim: "Maybe we could make a handoff to start improving the ios versions? Making sure it is
rock solid too?" and "We want to do as much work as possible without the Apple account". Stub IOS-9 in
`docs/agents/START-HERE-ios.md` (approved to start there, "Unattended day"). Simulator only; no Apple account.

## Work
**IOS-9. Layout: safe areas, Dynamic Island, rotation, dark/light, Dynamic Type, VoiceOver.** Acceptance: shots on iPhone
17 / 17e / Air / 17 Pro Max sims in light and dark; large text; VoiceOver reaches every card and button (T336 class).
Size: M.
  Sub-steps: **lock portrait on iPhone** (`expo.orientation`/`ios` Info.plist; check Android's setting and leave it);
  shots on iPhone 17 / 17e / Air / 17 Pro Max in light and dark; largest Dynamic Type; VoiceOver tree walk like T336
  (every card/button reachable); Dynamic Island / home-indicator insets; port `a11y-walk.mjs`. Mirrors: `check-colours`,
  `regs-text-scale.test.ts`, `a11y-walk.mjs`.

## Acceptance
shots on iPhone 17 / 17e / Air / 17 Pro Max sims in light and dark; large text; VoiceOver reaches every card and button (T336 class).

Depends: T718. Size: M. Owner: no (rotation answered 2026-11-14: portrait only).

## Results
- **Found on the 2026-11-14 baseline (0.7.9, iPhone 17, iOS 26.5), not fixed yet:** the "This water in the rule book p.N ↗"
  link draws its arrow as a blue EMOJI tile on iOS (U+2197 takes emoji presentation there; Android draws the plain
  arrow). Every "↗" in the app's text is suspect. Fix to try: the text variation selector (U+FE0E) after the arrow, or the
  app's own icon; check Android stays the same. Shot: baseline `006-tap-water-…png`.
- **Orientations in the built Info.plist:** Portrait and PortraitUpsideDown (Expo's `"portrait"`). iPhones without a
  home button ignore upside-down, so this is portrait only in practice; tighten to Portrait alone only if a run shows
  the app turning over.

## Found before this ticket started (2026-11-15, merged-branch simulator run)
- **Photo viewer:** its "Photo 1 of 1" line sits under the iPhone status-bar clock (no top safe-area inset). Seen on
  `ios/integration` and on the base alike, so not from the merge. Shot in the integration lane's session 3 folder
  (`integ-ios-3`, the modal-back photo step). To fix here: the viewer's header takes the top inset; check the Dynamic
  Island models too.

## Owner

- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
- [ ] 2026-11-20 — iPhone: keep the purple "Save spot" bar that rides on top of the keyboard while a spot's title or notes are typed (Q182)? Pictures: `docs/ios/shots/t723/after-l6-spot-notes-bar.jpg` (after), `before-l6-spot-save-row.jpg` (before). Default: keep as built. (from T723)

## Merged in 2026-12-04 (T1412)

### T721 — iOS: left-edge swipe back is dependable on every layer (IOS-4) (from T721-ios-back-swipe.md)
Status was OPEN, stopped 2026-11-22 by lane L8: a simulator drag-grid and layer walk plus a real-iPhone verdict (M, owner
needs a thumb). No commits. Source (same as T726's): owner 2026-11-14, verbatim: "Maybe we could make a handoff to start improving the ios versions? Making sure it is
rock solid too?" and "We want to do as much work as possible without the Apple account". Stub IOS-4 in
`docs/agents/START-HERE-ios.md`. Simulator only; no Apple account. Depends: T718. Size M. Owner: yes (a thumb on a real
iPhone is the judge; waits for T88).
Left: left-edge swipe back dependable by thumb and by the test bed; sheets, menu pages, walkthrough, rule book,
salmon/run-timing screens all leave predictably. Port `edge.mjs` and the `edge-back*.yaml` flows; sweep drag
height/speed grid, record which go back; walk every layer (water page, sheets, menu pages, walkthrough, rule book,
salmon/run timing, search) one step per swipe; fix hit area/threshold in `EdgeBack.tsx` if the grid fails (iOS-only
file); confirm Android untouched. Mirrors: `edge`, `back-layers.test.ts`. Acceptance: `back-layers`-style walk on
simulator; real-iPhone verdict (needs owner) recorded; if a fast mid-height drag still stays, fix the gesture or its hit area.
Owner lines: none open.

### T723 — iOS: salmon, run timing, search, saved spots, photos work on the simulator (IOS-6) (from T723-ios-screens-since-1105.md)
Status was IN REVIEW. Commits: d15784a4f (merged parts: keyboard + modal back + audit fixes G2, G5, G6, G8, G9, G11, the
arrow U+FE0E, in `ios/integration` 639d54d0d -> `redesign/stream-sections`, 2026-11-16); lane L6 (branch lane/l6-ios)
9e9c40b61, 31ae56eda, 83dbd63d1, 418f6f3a1. Same source quote as above. Item 3, the 10 iOS scenario ports, DROPPED:
owner 2026-11-20 01:56 (lane-plan batch), verbatim: "Make sure their tickets are  removed/completed/no doing labelled".
Owner answers: question 19, 10:29 (2026-11-16): "Yes, one at a time (Recommended)"; the two picks, 2026-11-16 12:08: "we should fix anything that doesnt seem desirable" -> the Save row lifted, the back strip stays 16 pt.
Built (L6): Save rides on the iPhone keyboard (`KeyboardBar.{d.ts,native,web}`, `InputAccessoryView`, one bar per field;
`keyboardDismissMode="on-drag"`); Conditions -> Alert me above the decimal pad (`ConditionsPanel`); the map's credits card
in `ModalBack` (`MapProps.modalBack`). Simulator `run-ios.mjs keyboard` 7 of 7 PASS (build 418f6f3a1, iPhone 17e, iOS 26.5).
Shots in `docs/ios/shots/{t723,audit-fixes,shared-fixes}/` (`after-l6-*`, `before-l6-*`).
Left:
- The owner's look at the Save bar (open line moved to the Owner block above).
- Not done, stay-out file `shell/SpotHost.tsx`: G6 parking "Use my location" still says "Could not find your location."
  with no button and reports nothing (proposed: `locate.here().then(..., (e) => { reportFailure(e); setParkingNotice(refusedLine(e) === MY_LOCATION.denied ? MY_LOCATION.denied : SPOT_WORDS.parkingNoFix); })`,
  then `<OpenSettings palette={palette} line={parkingNotice} />` under the notice in `SpotScreen`); G5 the parking pin
  "here" can pass `f.accuracy` to a notice (`roughFixLine(f.accuracy)` in `@app/core`).
- Not proven on iOS: G2 (no `[swap] apply` line logged; stage, read "Release, staged" in the Updates log, then the two
  gestures), G5, G9, the camera refusal (unit-tested only); T731's step into the next water; T734's `open-race` iOS twin
  (cold start -> search -> Open at once; Chilliwack + Fraser); the arrow in `accessibilityLabel` and the map's native
  text, `⚠` / `↩ Release` on a screen; a real thumb, other models' keyboard heights, iPad's floating keyboard,
  VoiceOver over the 16 pt edge strip.
- Audit findings with no fix: F4 `onTapUp` is Android-only (iOS waits ~300 ms for the double-tap recogniser;
  `run-ios.mjs regs-open`); F5 Android hides grey streams after a tab switch with a held picture (T451, Kotlin only), iOS
  none, cause in the shared MapLibre core; F11 the iOS `location` scenario's skip (`run-ios.mjs:297-304`) is a test-bed
  error: point it at Spots. T717 memory (see T360 / T740): a water's page 331 / 306 MB on build 081d93f90 against 213-230 MB
  on the baseline (8ba815a23). A tab tap with an iOS Modal open takes two taps (the first lands on the scrim).
Depends: T718. Size M-L. Acceptance: each scenario passes or its failure is ticketed. Audit table: git history,
`docs/ios/parity-audit.md`, deleted 2026-11-25.

## 2026-12-16: batch B8 (1.0.1)
- Portrait lock: `app.config.js` now sets `ios.infoPlist.UISupportedInterfaceOrientations = ["UIInterfaceOrientationPortrait"]`
  (Expo's `"portrait"` also listed upside-down); test in `app/tools/optional-portrait.test.ts`; the built simulator app's
  Info.plist (build of c9e9329db) lists only Portrait. Android untouched.
- Simulator walks (`largest-text-ios` scenario, staging build, iOS 26.5): iPhone 17e light and iPhone Air dark, at the "large"
  text size; map, search, day picker, conditions, facts, spots and More draw inside the safe areas, nothing under the clock or
  home indicator. The walk's regs step FAILED on both (harness cannot find a "Map" back control; 17e also failed its map-tab and
  Report steps on navigation), not on layout; pictures are not committed (owner 12-13). Left: iPhone 17 and 17 Pro Max, dark on 17e, light on Air,
  the VoiceOver walk and a Dynamic Type rerun after the harness fixes (each run is about 18 minutes).
