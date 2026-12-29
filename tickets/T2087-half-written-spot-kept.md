# T2087 — A half-written spot survives the camera and "All saved spots"

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2087 | A half-written spot survives the camera and "All saved spots" | OPEN | — | the fix (app) |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-photo, hunt-all-spots on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- Android: taking a photo can lose the spot you are writing, and the photo. On an Android phone that is short of memory, the phone can end
  the app while the camera is open. When you come back, the notes and photos are gone, and nothing is offered at the next start. The new
  “unfinished spot” is only kept when you press “Open Settings”.
- “All saved spots” throws away a half-written spot without asking. You write a new spot with notes and a photo, go back to the first step
  and press “All saved spots”. The page closes at once. The notes and the photo are gone, and the photo’s file stays on the phone.

## Work
- Keep the unfinished spot before the camera or the photo list opens. As a second step, also fetch the photo that Android still holds.
- Use the same question here when something was typed or added.

## Acceptance
- A test that fails today and pins this: The unfinished spot is offered again, with the photo you just took.
- A test that fails today and pins this: The app asks first, as it does for Cancel.

Size: S.
