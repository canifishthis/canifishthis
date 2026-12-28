# T2039 — A spot being written is kept when "Open Settings" ends the app

Status: IN PROGRESS — built, left (Claude): its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2039 | A spot being written is kept when "Open Settings" ends the app | IN PROGRESS | — | the merge, one try on a real iPhone |

Release: this release
Affects: mobile app

Source: bug hunt round 109, card isbug-r109-less-3 of the All findings page. Live in 1.0.0. Related: T723, T1315, T1698, T1700.

## What was wrong
- An iPhone ends an app when its camera switch is changed in Settings (Apple's word; not seen on a phone here). "Open Settings" under the camera sends
  a person there from the middle of a new spot. The spot, its name, notes and photos were gone.

## Owner
- [x] 2026-12-26 — yes, no note, to "The spot is still there when they come back." and "The app saves the unfinished spot on the phone when the
  button is pressed. At the next start it offers it again." (isbug-r109-less-3)
- [x] 2026-12-28 — "How should the app bring back a spot you did not finish?", the look and the new words: he picked A. A, the app asks at the next start: "You did not finish a spot" / "You did not finish a visit", "The app
  kept what you wrote for Crossing tailout.", "Keep adding", "Discard" (recommended, built). B, the page opens again by itself.
  Picture: project files `bug-fixes/looks/T2039-unfinished-spot.png`

## What it does now
- "Open Settings" on the add page (camera or location) writes what the page holds to a small file (`openSpotDraftStore`, `spotDraft.ts`): place, water,
  name, notes, stars, day, photos. It is taken away when the spot is saved or left for good. A second one does not take the first one's place.
- The next start offers it, once nothing else is up. Keep adding opens the page as it was. Discard asks once more, then deletes the text and its
  photos. Closing the box keeps it for the next start.
- New map data since then: the water is picked again on the map (its number can stand for another reach now); all else is kept.
- A spot that was saved after all is not offered, and its photos stay. Nothing is offered before the saved spots are read.

## Not covered
- An edit of a saved visit ("Open Settings" on a spot's own page) is still lost: the card was about a new spot.

## Acceptance
- `spotDraft.render.test.tsx`, `AddSpot.kept.test.tsx`. Tried in Chrome with the phone's screens. A second
  independent review found eight faults (W69); all but one (another box can come up over this one) are mended and tested.
- To do on a real iPhone (phone pass): refuse the camera, start a spot, press Open Settings, turn the camera on, come back.
