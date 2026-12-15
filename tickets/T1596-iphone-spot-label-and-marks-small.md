# T1596 — iPhone: a saved spot on the map has no name label, and its mark and the P are small

Status: DONE (a67697e12) — iPhone spot marks drawn at their size; the store scene's parking moved off the name; frame 6 re-shot

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1596 | iPhone: a saved spot on the map has no name label, and its mark and the P are small | DONE | a67697e12 | the other generated images on iPhone (nativeImages: gauge pill, hatches, access icons) go through the same double scale: check their size |

Source: T1567 store shots, 2026-12-15. Scene `07-spot-map` (scenarios-ios/store-shots.mjs) on n1_iphone_mapbox: the
spot at Stamp Falls shows a small mark, no "Stamp Falls" label, and a small parking P. The same scene on the Android
emulator (Mapbox) shows the name label and larger marks.

## Owner (2026-12-15, verbatim answer)
- [x] 2026-12-15 — Frame 6 (spot + parking map) on iPhone: spot has no label, small marks. Fix first or ship as is? → "B: Fix first" (2026-12-15)

## Found (2026-12-15, from the raw shots, no run yet)
- Marks: measured at equal point scale, the iPhone face and P draw about 9 pt where Android draws about 13-15 pt
  (`SPOT_PIN.face` 12, group 18), and the iPhone P's glyph is cut: the fault T1471 fixed for Android only
  (`app/packages/map/src/native/images.ts` `bindingScale` scales Android; iOS gets the 2x `pixelRatio` as is). Every
  generated image on the iPhone (`nativeImages`: gauge pill, hatches, access icons) likely draws at the same 2/3 size: check.
- Name: not a drawing fault. `spotMarkers` (`app/packages/core/src/spotPins.ts`) drops a name that would cross another
  face; the iPhone scene picked parking at 81%,42%, close to the spot, so the P face sits under the name's box. Android's
  parking was further east and its spot was selected. Fix in the scene (pick parking where Android did, select the spot),
  not in the app.

UI change: ui-change skill and AGENTS 34d apply (both engines; the fix should match the Android look, not a new look).

Severity: low-medium (anglers on iPhone cannot read their spot's name on the map). Model: Opus. Size: S-M. Owner: no
(match Android).
