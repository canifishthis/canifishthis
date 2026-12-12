# T1471 — Spot group and Parking marks drawn too small, glyph cut

Status: IN PROGRESS — 0.12.1: PR fix/0121-small-map; left (Claude): review, merge, then phone pictures on the internal rc

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1471 | Spot group and Parking marks drawn too small, glyph cut | IN PROGRESS | 45b55ed59 | all (Claude): iPhone picture; other Android densities on the internal rc |

Source: batch 4 Android proof run, 2026-12-08 (`T1471-files/android-small-marks.jpg`): the spot group mark ("2") and
the Parking "P" draw at about 11 dp, and the glyph is cut at its edge. In today's app; not caused by batch 4.

## Owner (2026-12-08)
- [x] 2026-12-08 — Fix now or later? → "A: Ticket for 0.12.1" (2026-12-08)

## Work
Find why the mark images draw at ~11 dp (image pixel ratio, icon size, or sprite scale) on the phone map; draw them at
the size the map key uses with the glyph whole; pictures on both phones for the owner. Size: S.

## Result (0.12.1 lane B)
Cause: Android's Mapbox binding is given an image's `scale` twice (`View.tsx` `imageEntries`: the entry's `scale` and the one inside `image`, which
`RNMBXImagesManager.imageInfo` multiplies) and applies the bitmap's own density on top, so the 2x mark images were drawn at about 2.7 times their ratio.
`bindingScale` (`native/images.ts`) hands Android the square root of the ratio over the measured constant. The iPhone's scale is unchanged. Measured on the Pixel emulator (density 2.625): the group face drew 13 dp at 2, 92 dp at 0.76, 14 dp at 1.73 and 15 dp at 1.54 (the one kept), glyph whole in light and dark
(`T1471-files/after-android-marks-light.jpg`, `after-android-marks-dark.jpg`; `attempt-android-marks-too-big.jpg` is the first try, at 0.76). 15 dp is a little under the 18 dp meant: one more tuning step on the internal rc, and other phone densities are not measured.
The marks keep the owner's sizes (`SPOT_PIN`: group face 18 dp); the key has no spot entry to match.
