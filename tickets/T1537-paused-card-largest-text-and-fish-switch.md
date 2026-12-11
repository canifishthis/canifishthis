# T1537 — The paused-map card overlaps the water page at largest text, and the fish switch still shows

Status: OPEN — 0.12.1; found by the phone pictures of T1386's card after #824 (2026-12-11)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1537 | The paused-map card overlaps the water page at largest text, and the fish switch still shows | OPEN | — | fix both, then the same phone pictures again (Android + iOS) |

Source: the 0.12.1 rest chat's phone shots of the T1386 paused card on main d132af5d5 (Android repack of 990de6608 and
iOS full build), state forced locally (`EXPO_PUBLIC_REPORT_URL=off` + a cached `map-guard.json` on the device). Owner
pick (T1386 Owner): the card A with three lines, and the card hides the Key and fish buttons. Pictures (session
scratchpad, not durable): `phone-paused-combined.png`; the scratch scenarios `paused-shots.mjs` (Android and iOS) sit
uncommitted in `../wt-0121-rest-shots`; reuse them for the after shots.

## Bugs
1. Largest text, the water page's Map view (`MiniMap` → `PausedMap`), both phones: the card is taller than the map
   box and draws over the water name above it and the Downstream / Upstream buttons below it ("Rules, lists and water
   pages still work." on top of "Downstream into Vedder River"). The main tab is fine. Fix: the card fits its box
   (scrolls inside it, or the box grows); never cut (the never-cut guards).
2. The main tab still shows the Game fish | Salmon switch while the map is held (the Key is hidden). The pick says
   the card hides the fish buttons. `InfoFoot.tsx` hides "the species"; the switch is drawn elsewhere.
3. Not a bug by the pick, for the owner to see: Layers and locate (main tab) and Layers + offline download (water Map
   view) stay on the paused card, and do nothing useful there. Default: hide them with the Key (ask if unsure).

## Also
`n1_pixel_mapbox` may still be at font scale 2.0 (a shot failed before it reset): `adb shell settings put system
font_scale 1.0` on its next boot. One extra Mapbox user was spent on `n1_pixel_b` by an aborted fresh install.

## Acceptance
The same shots (step 3 main + water, step 2 main; light, dark, largest text; Android + iOS) show no overlap and no
fish switch; a render test at large text pins the water card inside its box. Size: S. Owner: answered (below).

## Owner

- [x] 2026-12-11 — Seeing the phone pictures: "the small maps when text is big overflows instead we should have a
  smaller pop up for the small maps just saying it is paused." So the small maps (the water page's Map view, MiniMap)
  get a compact notice: the pause icon and the title line only ("The map is paused." / step 2 "This app has no map
  for now."), at every text size; the main tab keeps the full three-line card.

