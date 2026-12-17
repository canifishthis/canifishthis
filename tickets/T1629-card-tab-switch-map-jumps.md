# T1629 — Switching a card's tabs to Facts shows the map in the wrong place, then it jumps and recolours

Status: OPEN — 1.0.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1629 | Switching a card's tabs to Facts shows the map in the wrong place, then it jumps and recolours | OPEN — 1.0.1 | — | measure the steps on a phone, then hold the window covered until the map is fitted; the UI pick goes to the owner (34d) |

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

Depends: T1506 (the window). Size: M. Owner: yes (the look of the covered slot, 34d). Default: option A.
