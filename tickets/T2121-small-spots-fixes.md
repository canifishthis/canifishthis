# T2121 — Small repairs on the Spots pages: the note box, the delete question, photos

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2121 | Small repairs on the Spots pages: the note box, the delete question, photos | IN PROGRESS — built, in its pull request | — | the merge; the looks on a phone (T1600 page) |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-ios-bar: You cannot see what you type in a visit note. Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-spots-4: A note for one spot can be saved to another spot. Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-spots-15: Should we fix the delete question with the new words? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-g-water, items 6 and 7 (the last step of Add; several photos): → "Yes, all" (2026-12-28)

## What it does now
- **The note box (ui-ios-bar).** On an iPhone the add page was moved twice for the keyboard: the page was lifted, and its scroll made room. The
  lift was too small by the room at the top of the screen, so a strip of the page's own Save row stood over the line being typed. Now only the
  scroll makes room, as on a spot's and a visit's own page, which had no lift. Test: `AddSpot.test.tsx` "(T2121)".
- **A note stays with its own spot (ui-spots-4).** The add page held one note for whatever spot was chosen. Now what is typed for one spot is
  written down as its own unfinished visit, with its stars, day and photos, when the page turns to another spot, and the next form is empty.
  It stands there again at its own spot ("+ Visit", or Add a visit on the spot's page), and is offered at the next start (T2039). A new spot half
  written waits the same way. Going back to step 1 from such a visit no longer asks "Discard this spot?" when you then leave: nothing is lost.
  A question names only what this page would delete: over a new spot that waits it asks about the visit, and Discard leaves the new spot kept.
  A phone that refuses to write keeps the page on the note and says so. Tests: `addSpot.draft.render.test.tsx`, `spotDraft.render.test.tsx`.
- **The delete question (ui-spots-15)** says "Delete Bridge pool?" and "Its 2 visits, with your notes and photos, are saved only on this phone. You
  cannot undo this." With one visit: "Its 1 visit, with your notes and photos, is saved…"; with none: "It is saved only on this phone. …".
- **The last step of Add (ui-g-water 6)** opens at its top, and so does every step, forward and back.
- **Several photos in one go (ui-g-water 7).** The phone's photo picker takes as many as you choose, on the add page and in a visit's edit; the
  camera takes one. They are stored one after the other in the order chosen, with "Adding the photos…", and Save waits. One that cannot be stored
  is said, and the others are added. Tests: `photos.render.test.tsx`, `pickPhoto.native.test.ts`, `pickPhoto.web.test.ts`.

## After review (2026-12-29)
- Back on a phone that cannot write the note down asks the delete question, so the page can be left.
- Kept notes that cannot be read now are not written over, and a write cut short is read from its `.part` file.
- An older version's draft of a visit and a new spot is kept as two.
- Left: one photo the phone cannot read refuses the whole choice (Expo's picker); its words need the owner.

## Acceptance
- A test per item that fails on the old code. The note box is looked at on an iPhone (no iPhone in the cloud).

Size: S.
