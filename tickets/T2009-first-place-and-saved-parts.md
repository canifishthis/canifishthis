# T2009 — A late first place leaves the map alone, and a saved part is told as its own

Status: DONE — merged 2026-12-25 (2c3b232c7, PR 1404)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2009 | A late first place leaves the map alone, and a saved part is told as its own | DONE | 2c3b232c7 | — |

Release: this release
Affects: both apps

Source: bug hunt r92-here-1, -2, -4 and -5: four faults in T1957 and T1958, merged the same day and never live, so mended without a new question. No new words.
r92-here-3 (a rough reading while the map follows) is older and waits for Dawson's answer on the All findings page.

## What changed
- **The open's first place comes late.** The app opened, the reader searched Nelson, and seconds later the map jumped to where they were. Now, once the map was
  moved or zoomed, or a search or a water was opened, only the dot is shown. The button still centres, also when it is pressed while the app is still looking.
- **A water opened after a rough place.** The better place no longer moves the map under the page, so Back comes to the map that was left.
- **From 150 m to 80 m.** The line "Your phone placed you only to about …" goes as soon as the place is good to 100 m; it no longer waits for one twice as sure.
- **A part saved with app 1.0.0** was called "Nothing saved for this part." on 164 of 1,338 parts, and 82 times another part had its tick. The app compared the
  outline's box with the part's box. The release makes that box on the flat BC Albers map and turns it into degrees, which makes it kilometres wider for a long
  narrow part. `partBox.ts` makes the same box from the saved outline.

## Checked
- Every part of the 1,338 in the staging release (waters of several parts), its lines read from the staging map: 7 are not told as their own (they say what
  they said before: "Saved on another part"), and none is told as another's. New saves keep their part's name and never need this.
- Tests of the hook, the Shell's open, the box against pyproj's. In Chrome on staging data with a late stand-in for the location. Not on a phone.

## Test on the Mac
Line 47 of `T1600-files/cloud-mac-checks.md`.
