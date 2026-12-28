# T1839 — A town's list of waters: every named lake in it, tidal water out of it

Status: IN PROGRESS — built, waits for its review and the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1839 | A town's list of waters: every named lake in it, tidal water out of it | IN PROGRESS | — | merge before the data build; look at Vancouver and Steveston in the new data |

Release: this release
Affects: data

Source: two bugs of the All findings page (bug hunt rounds 25 and 30).

## Owner
- [x] 2026-12-24 — isbug-r25-names-1, "255 small lakes and marshes beside a town are in no town's list": "yes"
- [x] 2026-12-24 — isbug-r30-trips-1, the Fraser River opened from Steveston gives the rules above Mission: "yes", with the note "I think
  Fraser maybe just shouldn't even show up here tidal shouldn't proplmpt being in search"

## What changes for an angler
- Vancouver's list gets Trout Lake, Kelowna's gets Frazer Lake, and so on: a lake no stream runs through was left out, because the
  build measured only to lines. Such a lake is now measured to its outline. "trout lake vancouver" finds it too.
- A town measures a river to its fresh water only. Steveston and New Westminster no longer list the Fraser (its fresh water starts at
  Mission, more than 25 km away). A town within 25 km of Mission lists it at the true distance to that part.
- A water that is all tidal (16 Fraser channels and sloughs, such as Cannery Channel, and Nitinat Lake, which the book marks tidal) is in no
  town's list. Its own name still finds it, with its tidal card.

## How
- `_place_water` (pipeline/deliver/bundle/build.py) takes the reach run's `tidal` sections, the ones the app calls tidal, and leaves
  them out. The reach run is picked at the start of the bundle build now (`_reaches_for`), so a missing one stops the build sooner.
- A named water with no line and no outline stops the build and names itself. In the release of December 22 every named water had a
  place on the map, so none is expected.
- The mini release is cut again: three of its waters with an outline only are now in Stubville's list.

## To look at after the data build
- Vancouver lists Trout Lake; Steveston lists no Fraser River; Port Alberni still lists the Somass River.
