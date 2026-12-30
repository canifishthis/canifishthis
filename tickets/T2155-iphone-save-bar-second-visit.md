# T2155 — On an iPhone, "Add a visit" right after saving a new spot has no "Save visit" bar over the keyboard

Status: IN PROGRESS — built, in its pull request; waits for a check on the iPhone simulator.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2155 | iPhone: the "Save visit" bar is missing over the keyboard right after a new spot is saved | IN PROGRESS — built, in its pull request | — | the check on the iPhone simulator, the merge |

Release: this release
Affects: mobile app

Source: the Mac's try at T1426 item 4 on rc 3's code (e44050cf8), iPhone 17 simulator, iOS 26.5, 2026-12-30: every time after a new spot; never on a fresh start (3 of 3).

## Owner
- [x] 2026-12-30 — "On the iPhone simulator, right after you save a new spot, "Add a visit" opens the keyboard without the "Save visit" bar above it. May I fix it, for rc 4 if it's ready in time?" → "Yes you can fix it"
- [x] 2026-12-30 — "When you add a new spot, the "About" box also seems to miss the "Next" bar that the name box has. May I fix that in the same change?" → "Yes to other thing too."

## Cause (read in React Native 0.88.0's source, confirmed on the iPhone simulator 2026-12-30)
React Native keeps the native view of a text field that went away and hands it to the next field. On the way it wipes the name of the bar
(`prepareForRecycle` in `RCTTextInputComponentView.mm`) but keeps the old field's settings. The next field names the same bar, so it looks unchanged and the name is
never set again; the bar then finds no field. The notes of a new spot's step 3 and of "Add a visit" are such a pair.
On rc 3 the first "Add a visit" of a run has the bar, the second and third do not; "About" never has "Next".

## What it does
- `useBarId`: a field and its bar get a new id each time the field opens, so no name is met twice. Nothing on the screen changes; the test ids are the same.
- The same for every field with a bar, as all have the cause: the visit's notes, the new spot's name, the coordinates, the edit of a spot and of a
  visit, and the number in the alert form (its "Done").
- A new spot's name and "About" named one bar, and iOS hands a bar to the first field that names it only: "About" now has its own, with the same Next.
- Enter coordinates opens with the keyboard up. `autoFocus` raised it before the bar had found its field, so "Use this point" was not seen until something was
  typed. On an iPhone the field is now focused once the page and its bar are up; Android keeps `autoFocus`.

## On the Mac (iPhone simulator, software keyboard on)
1. Save a new spot with a visit note, then "Add a visit" and tap the notes: "Save visit" is above the keyboard. Save from it, then add another visit: the bar is there again.
2. On that visit: Edit, tap the notes, save from the bar; Edit again: the bar is there again. The same with the spot's name and description.
3. Add a spot > Enter coordinates: the keyboard comes up by itself with "Use this point" above it, before anything is typed. Type a point, Back, Enter coordinates again: the same.
4. A new spot, step 2: tap the name, then "About": "Next" is above the keyboard for both, and it goes to step 3.
5. Alerts on a gauge: tap the number, "Done"; switch to the other kind of level and back, tap the number again: "Done" is there.

Passed on b5cf99fd8 (iPhone simulator, 2026-12-30): 1, 2 and 5. Still to check: 3 and 4.
