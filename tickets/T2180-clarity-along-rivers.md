# T2180 — Clarity can change partway along a river

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2180 | Clarity can change partway along a river | IN PROGRESS | | The feeds worker publishing the places file; the map's drops, once the owner has picked the map's look |

Release: this release
Affects: both apps

Nothing an angler sees changes: no screen asks for it, and the daily step that writes it is off.

Source: the owner, 2027-01-01, on the Conditions map's rivers: "Make sure it can do stuff like chaekamus with the color changing midway", and later "I am leaning drops too".

## What changed
- SILT's daily file also tells the step of each of its own 10,452 stretches (`stretches` in `river-clarity/1`). A section of the release is not cut where clarity changes.
- A second file says where the stretches are: 49,525 points, about every 2 km, none in lakes (`clarity-places/1`, core `clarityPlaces.ts`). It is 180 KB to fetch and changes only with the model.
- Both carry the name of their set of stretches. Two that differ give no drops.
- The app can read both (`data/src/feed/clarity.ts`, `places`) and keeps the places on the device.

## Why not cut the sections
Up to 2,588 more borders, new section numbers, new map tiles and a full data build, and all of it again for each model that moves a border.

## Limits
- 44 short stretches have no point, as their points would lie in lakes.
- SILT needs its newest bundle (format 2). The one of format 1 was never put up.

## Test
`core/src/clarityPlaces.test.ts`, `data/src/feed/clarity.test.ts`, `pipeline/tests/test_silt.py`. The files of January 1, 2027 went through the app's reader. Not seen on a map.
