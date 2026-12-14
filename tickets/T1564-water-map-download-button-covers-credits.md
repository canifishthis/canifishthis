# T1564 — Water page Map tab: the download button covers the credits "i"

Status: IN PROGRESS — built; Pixel and iPhone proofs PASS; left (Claude): the PR after #899 merges, then the merge queue — rc.3 (owner 2026-12-13); owner picked D (under Layers) 2026-12-14; stacked on #899 (T1549)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1564 | Water page Map tab: the download button covers the credits "i" | IN PROGRESS | b196d10f3 f3b7c8c31 9fc4efe9e 2ee248f22 | the PR after #899 merges |

Source: owner 2026-12-13 (rc.3 chat C prompt): "the Map tab's download button covers the "i" credits button (named
waters too)". Seen first in the T1545 phone run 2026-12-13T20-50-23, shot 9 (unnamed stream). That run's folder is gone with
its worktree.

## Why
The folded credits "i" must stay reachable (owner T1497: "must still be able to find the licence information"). On the
water page's Map tab the satellite download button stands on top of it, on named and unnamed waters.

## Cause
`app/packages/ui-native/src/water/WaterMapView.tsx`, the T1502 rail: `position: "absolute", right: MAP_EDGE,
bottom: MAP_EDGE`. MapCredits (`app/packages/map/src/MapCredits.tsx`, row from `footRow` in `app/packages/map/src/chrome.ts`)
puts the folded "i" in the same bottom-right corner. Nothing tells the map that a button stands there: compare the small map's Key
button, which stands over the credits row (`smallKeyBottom`, T1536), and `MapProps.cornerButton` (T1464), which makes the
words end before a corner button.

## Work
1. Build 2-3 placements in the app (AGENTS 34d, ui-change skill), e.g. A the rail stands over the credits row like the
   small map's Key (`smallKeyBottom`); B the rail keeps its corner and the credits row ends before it (`cornerButton`);
   C the rail moves to the map's other foot corner. Shoot each on a named and an unnamed water; the owner picks.
2. Both engines (web MapLibre + phone Mapbox) where the rail is drawn; a test that the rail's box and the credits mark's
   box do not overlap.
3. Proof on n1_pixel_mapbox / n1_pixel_b and n1_iphone_mapbox (reinstall only).

## Acceptance
On a named and an unnamed water's Map tab, the "i" and the download button are both fully visible and both open on a tap,
on Pixel and iPhone. Severity: polish (the licence words must stay reachable). Size: S.

## Proof
- Pixel (`n1_pixel_b`, 360 dp, light), scenario `t1564-proof`, run t1564-proof4 2026-12-14: PASS 3/3. Named (Mamquam River)
  and unnamed stream: the download button 27 px under Layers, right edges level, clear of the "i"; the button opens the save
  window; the "i" opens the words, the words open the credits card. (proof3 failed only because the words fold back after
  `CREDITS_FOLD_MS`, 5 s, before the test read them: the check now taps the "i" and the words in one flow, `tap-id-then`.)
- Check: `pnpm -C app check` green except one collision (two checks ran the crash-stub test on :53535 at once); that file alone: 3/3 PASS.
- iPhone (`n1_iphone_mapbox`, light), scenario `t1564-proof-ios`, run t1564-ios1 2026-12-14: PASS 3/3. Named (Mamquam River) and
  unnamed stream: the button 9 pt under Layers, right edges level, clear of the "i"; the button opens the save window; the "i"
  opens the words, the words open the credits card.

## Owner
- [x] 2026-12-13 — Fix in rc.3 or later? (rc.3 options first / rc.3 smallest move / wait for 0.12.2) → "rc.3, options first (Recommended)" (2026-12-13).
- [x] 2026-12-13 — Pick the placement from the pictures (after T1549 merges). → "D: under Layers (Recommended)" (2026-12-14)
  - 2026-12-13 23:40 — options Today/A/B/C shown; owner: "maybe under layer button instead?" → D (under Layers) built and shown next to A.
