# T2097 — The Add and visit pages: Discard leaves, a visit names its spot

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2097 | The Add and visit pages: Discard leaves, a visit names its spot | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-spots-1: Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-spots-3: How should the visit page show which spot it is for? → "A: Name on top" (2026-12-28)
- [x] 2026-12-28 — ui-spots-10: How should the buttons in the discard question look? → "A: Keep on top" (2026-12-28)

## What was wrong
- **Discard does not leave the Add page, and it deletes your photo.** You start a spot or a visit, go back, and press
  Discard. The same page stays, with your words in it. The first Discard has already deleted an added photo.
- **The page for a new visit does not say which spot it is for.** The title is only Add. The name of the spot is
  nowhere. If you go back, it asks “Discard this spot?”, but it is only a visit.
- **Discard is the strongest button.** Discard is solid purple, on its own line, and larger than Save and close. A
  fast thumb loses the work.

## Work
- ui-spots-1: Discard leaves the page at once and goes back to where you came from.
- ui-spots-3: The name and the river stay at the top while you scroll.
- ui-spots-10: The button that keeps your work is solid and on top; Keep editing and Discard share the next line.

## What it does now
- "Discard" closes the Add page at once and goes back to the page it came from: the spot, the list or the map. Before, it went through the one
  Back, and the page's own back layer took it. The photo's file is deleted with that leave, never while the question is open.
- A visit's page says "Add a visit" and names the spot and its water above the scroll, with no three steps. It asks "Discard this visit?".
  The box for an unfinished visit at the next start (T2039) asks the same.
- The question names what Discard deletes: a visit left on step 1 is still "this visit". A visit begun over a half-written new spot deletes both, so a
  tapped alert asks "Discard this spot?" on the new spot's own page, never under the saved spot's name; "Keep adding" goes back to the visit.
- "Save and close", "Keep adding" and "Keep the visit" are the solid buttons, on top. "Discard" is a plain frame with red words (`Button`
  kind `lose`). The two questions that delete are as before.
- Built on T2087 (its kept draft and photo); guards: `back.test.tsx` "(T2097)", `Confirm.test.tsx`, `AddSpot.test.tsx`.

## Acceptance
- Discard leaves the page at once from every step, for a new spot and a new visit, and the photo is deleted only then.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: S.
