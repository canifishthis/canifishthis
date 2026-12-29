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

## Seen on the real app (Android, 1.1.0 rc 2, 2026-12-28)
- With "Don't keep activities" on, the camera was not needed: leaving a half-written spot or visit for the phone's Settings and coming back lost all
  but the pin, and no unfinished spot was offered after a restart. Android takes the page away and makes it again while the app itself lives on.

## What it does now
- The add page writes the spot or visit down (the same file as T2039) each time the app goes to the background, before the camera or the photo picker
  opens, and again when that closes. It is taken away when the spot is saved or thrown away, or when the page is closed with
  nothing typed.
- Android took only the page away: it opens again as it was left, with nothing asked. The phone ended the app: the next start
  offers the spot as today. A pin with nothing typed is not offered then. An earlier page's draft never fills another add page.
- After the camera, the page also asks Android for a photo that it still holds, and adds it. A photo that cannot be read is said on the page.
- "All saved spots" asks the same question as Cancel when something was typed or added. "Discard" goes to the list and deletes the photo's file.
- The phone test bed (`app/tools/testbed`) throws away an unfinished spot that an earlier walk left, and says so in its report.

## Not covered
- The photo itself, when Android took only the page away. By its code, `expo-image-picker` 58.0.10 then never hands the photo over, and answers
  every later pick as "closed" until the app is closed fully. The words are kept. A fix is a patch of that library.
- An edit of a saved visit: the kept draft opens on the add page and cannot hold an edit. Its text and its new photo are still lost.
- "Not now" (closing the box) keeps the spot, but a photo that Android held is gone at the start after that.
- A page taken away while its save is running opens empty, as before; the save itself goes on.
- "Discard" that stays on the Add a visit page (found in the same walk) is its own bug and is not touched here.

## Acceptance
- Written down when the app goes to the background, and opened again as it was: `AddSpot.kept.test.tsx`, `spotDraft.render.test.tsx`.
- The unfinished spot is offered again; a photo that Android hands over is added: `addSpot.draft.render.test.tsx`, `pickPhoto.native.test.ts`.
- The app asks first, as it does for Cancel: `addSpot.draft.render.test.tsx`.
- To do on a real Android phone (its lines in `T1600-files/cloud-mac-checks.md`): the tests stand in for Android and for the phone's camera.

Size: S.
