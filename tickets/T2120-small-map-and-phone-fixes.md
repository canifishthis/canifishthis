# T2120 — Small map and phone fixes: back swipe, start place, mobile data, Runs map

Status: IN PROGRESS, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2120 | Small map and phone fixes: back swipe, start place, mobile data, Runs map | IN PROGRESS, in its pull request | — | the merge; the iPhone back swipe has its own pull request, and is tried on a real iPhone at the release pass |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-ios-swipe: Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-find-10: Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-read-18: Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-water-4: Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-g-map: Do all of these (7 small repairs)? → "Yes, all" (2026-12-28)

## What was wrong
- **On a river's Map tab, the back swipe only moves the map** (iPhone). From Rules the same swipe goes back.
- **Each new start goes back to Chilliwack.** You look at Merritt, close the app and open it again.
- **Offline maps can change your choice "Ask" for mobile data.** It shows "Wi-Fi only", and a tap there loses your choice.
- **A tap on Coho also leaves Steelhead on** on the Runs map, in the same colour and out of sight.
- **Seven small repairs**: the Key moves when a colour is tapped; "Done" on the first notice; the location question over the
  first tour card; the list of parts does not follow the steps; Back from a page inside About; "Trout and char" over its
  limit at 320 px; the Layers button over a place name.

## Work
- ui-ios-swipe: a strip as wide as the map's margin (16 px) keeps the map's own drag off the left edge, on iPhone only, where the map begins at the
  window's left edge (not beside the words, as on a phone held sideways). A tap
  on that strip picks no water; the rest of the map does as before.
- ui-find-10: the browse map's place is kept in a small file on the device a second after the map rests, or at once when the app leaves the front, and is the start value of the
  next open. The reader's location, a link and a map held over a restart of the screen still come first.
- ui-read-18: Offline maps draws the setting that Settings has (Always, Ask, Wi-Fi only), on the one stored value.
- ui-water-4: a tap on a fish shows that fish alone, "All" shows every fish. Two or three fish at once can no longer be chosen (the card
  said so); the long press that did the same is gone. A stored pair from before starts as for a new reader (steelhead).
- ui-g-map, seven parts:
  1. "Show all" is a row at the foot of the open Key, always there (faded with nothing to undo), so nothing moves; the bar's
     second row comes once the Key is shut.
  2. No "Done" on the first notice, nor on the units step: their one button each. Back and a tap beside still close them.
  3. The phone's location question waits for the tour's end or its Skip; in the app the tour's last card says that it comes.
     The bell's sheet and the other windows that open by themselves wait until it is answered.
  4. The list of parts follows a step or a tap on the map, just far enough, and keeps the shown part in view while the list or its
     rows change size; the reader's own scroll stays.
  5. Back from a page opened off About or Help returns there, at the same place, and is named "About" or "Help".
  6. Where a fold's name and limit do not fit side by side (Trout and char at 320 px), the limit goes under the name.
  7. A mark's name keeps clear of the map's round buttons at the right: it hangs on its ring's other side.

## Acceptance
- A test per item that fails on the old code. Pictures of each changed screen at 390 and 320 wide.
- On a real iPhone, a swipe from the very edge of a water's Map tab goes back, and the map can still be moved.

Size: S.
