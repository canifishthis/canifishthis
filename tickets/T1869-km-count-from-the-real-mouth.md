# T1869 — A river whose mouth is outside B.C. counts its km from the real mouth

Status: IN PROGRESS — built in the data branch, waits for the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1869 | A river whose mouth is outside B.C. counts its km from the real mouth | IN PROGRESS | — | the data build on the Mac |

Release: this release
Affects: both apps, data

Source: the bug hunt (r42-along-2), confirmed by the owner on the findings page on 2026-12-24.

## What was wrong
The Similkameen's list of parts says "Region 2 boundary (km 199.4)", and its Facts say "198 km long" and "Similkameen Falls 148.3" under "km from the
mouth". The parts count from the real mouth in Washington. Facts counted from the place where the river enters B.C., 44.8 km higher.

## What changes
- Every km on Facts counts from the real mouth: the list "Along the river", the rapids, and how far fish can swim up. The falls read 193.1.
- The length says that it is the part in B.C.: "198 km long in B.C."
- The FWA's own measure holds the km below the border, so this works for all such rivers, not only the ten with a km in a part's name: Liard 372.8, Wapiti
  168.0, Little Hay 76.4, Pouce Coupé 50.6, Petitot 49.5, Similkameen 44.8, and also the Peace 1,531.7 and the Columbia 1,175.6.

## How it is made
`spans.km_outside_bc`: a stream whose main stem's lowest piece begins at the B.C. outline (or past it), above measure 0, with no water below it in the
graph. The bundle and core carry {item: km} in `meta.km_outside_bc`; an older app does not read it, and an older release leaves the app as it was. The
places on the map stay in the facts' own km.

## What the Mac must look at
- The build prints how many streams have their mouth outside B.C. The 1.1.0 build has 117 ("about 200" also counted rivers that cross the border and have their mouth here); ten or none: stop.
  Not among them: the Okanagan, the Skagit and the Teslin, which run into water of our map before the border.
- Facts of the Similkameen, Liard and Peace: the length says "in B.C.", and the km agree with the names of the parts. The Fraser and the Cowichan: no change.

## Not changed
The rings of "save a stretch" on the map still count from the border.
On such a river "at the mouth" beside the August water temperature and the elevation still means the place where it leaves B.C.

## Owner
- [x] 2026-12-24 — Is it a bug that Facts counts from the border and the parts from the real mouth? (r42-along-2) yes, "Or both from real mouth?"
