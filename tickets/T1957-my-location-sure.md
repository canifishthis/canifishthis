# T1957 — My location shows when the phone is not sure, and goes to the better place

Status: IN PROGRESS — on `fix/T1957-my-location`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1957 | My location shows when the phone is not sure, and goes to the better place | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r68-bank-1 to -3.

## Owner

- [x] 2026-12-25 — isbug-r68-bank-1, on the findings page: "When the place is not sure, over 100 m, the map goes out until the whole circle shows. It says the
  line that “Add a spot” already has: “Your phone placed you only to about 3 km”." → **"Yes, fix it"**, with the note "Also when finding location
  the bullseye on map should have loading icon" (the loading sign is a new look: T2000)
- [x] 2026-12-25 — isbug-r68-bank-2: "The map moves with a much better place, until the person moves the map with a finger." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r68-bank-3: "The app asks for the place before it takes the start map. The test also gets what the real app has, so it can find
  this." → **"Yes, fix it"**

## What changed
- **Not sure.** Over 100 m the map goes only as near as shows the whole circle (`roughFixZoom`: it fits a 320 px wide phone), on a press, on the open and
  on "follow". The line over the map: "Your phone placed you only to about 3 km."
- **A better place.** Each reading at least twice as sure as the one the map stands on moves the map there, and changes or removes the line. It ends once the
  place is good to 100 m. A finger on the map, a zoom, a search or a water opened ends it too: then only the dot moves and the line goes.
- **The open.** The Shell put its own start camera into the app's `cameraHold` and then read it back as "a camera from before", so no open went to the reader.
  It reads the hold first now. The test hands the Shell an empty hold, as the app does; it failed before the fix.

"Much better" = at least twice as sure is Claude's number.

## Checked
Tests of the hook, the Shell's open and the map's camera; and in Chrome on staging data with a stand-in for the location. Not on a phone.

## Test on the Mac
Line 39 of `T1600-files/cloud-mac-checks.md`.
