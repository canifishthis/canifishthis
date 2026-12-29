# T2087 — A half-written spot survives the camera and "All saved spots"

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2087 | A half-written spot survives the camera and "All saved spots" | IN PROGRESS — built, in its pull request | — | the merge |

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

## What it does now
- The add page writes the spot or visit down before the camera or the photo picker opens (the same file as T2039), and again when it closes. It is
  taken away when the spot is saved or thrown away, or when the page is closed with nothing typed.
- If Android ended the app meanwhile, the next start offers the spot as today. "Keep adding" opens it and adds the photo that Android still holds.
  A photo that cannot be read is said on the page, as any other.
- "All saved spots" asks the same question as Cancel when something was typed or added. "Discard" goes to the list and deletes the photo's file.

## Not covered
- An edit of a saved visit: the kept draft opens on the add page and cannot hold an edit. Its text and its new photo are still lost.
- "Not now" (closing the box) keeps the spot, but the photo that Android held is gone at the start after that.
- What is typed after the last photo is not written down until the next photo (or "Open Settings").

## Acceptance
- The unfinished spot is offered again, with the photo you just took: `addSpot.draft.render.test.tsx`, `pickPhoto.native.test.ts`.
- The app asks first, as it does for Cancel: `addSpot.draft.render.test.tsx`.
- To do on a real Android phone (its lines in `T1600-files/cloud-mac-checks.md`): the tests stand in for the phone's camera.

Size: S.
