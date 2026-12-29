# T2108 — The box behind map labels on an iPhone

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2108 | The box behind map labels on an iPhone | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: mobile app

Source: the checks of 1.1.0-rc.2 on the real phones, 2026-12-28.

## Owner
- [x] 2026-12-28 — "Yes, all six" on the card "Fix the six new small bugs for 1.1.0". No new words and no new look.

## What was wrong
- On an iPhone the box behind a gauge's label and a boundary mark's label is probably missing (read in the code, not yet seen on a screen).
  The phone's log repeats "expected stretchX area lies within an image (width 24), got { left: 6, right: 42 }".
- Cause: the box says in its own pixels which part may stretch. The iPhone's map library multiplies those numbers by the image's scale, 2.
  They then lie outside the image, and the map refuses the image. Android's library does not multiply them.

## Work
- On an iPhone, hand the numbers over divided by that scale. The box as it was designed for Android and the web. Android stays as it is.

## What it does now
- `stretchBox` (`app/packages/map/src/native/images.ts`) makes both boxes for the phone. On an iPhone the numbers are divided by the scale
  they are multiplied by, so the map gets 3 to 21 for the 24 pixel image.
- The iPhone's library also multiplies the scale by itself (T1596), which would draw the edge and corners at half size. The boxes now use
  the same corrected scale as the spot marks (`bindingScale`).
- Android is handed exactly what it was handed before.

## Acceptance
- A test that fails on the old code and pins what each platform is handed. Done: `app/packages/map/src/native/label-box.test.ts` "(T2108)":
  the iPhone test failed on the old code (32 where 16 belongs); the Android test passed before and after.
- Not checked: an iPhone or its simulator. The steps are for the release pass.

Size: S.
