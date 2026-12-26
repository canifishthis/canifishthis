# T2038 — Adding a spot: a rough place says so, and gives no distances

Status: IN PROGRESS — built on fix/T2036-visit-weather

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2038 | Adding a spot: a rough place says so, and gives no distances | IN PROGRESS | — | the merge |

Release: this release
Affects: mobile app

Source: bug hunt round 109, cards isbug-r109-less-4 and -5 of the All findings page. Live in 1.0.0. Related: T1957, T2009, T1315.

## What was wrong
- A person who lets the app know only the rough place taps "At my location". A sharp pin stood on a river that may not be theirs, and the app asked
  them to tap the water. The line that the place is rough came one page later.
- The saved spots said "3 km away" from a place known only to 4 km, or from the grey dot's old place.

## Owner
- [x] 2026-12-26 — yes, no note, to "The app says that the place is rough." and "The same line as on the main map shows here: “Your phone placed you only
  to about 4 km.” The map opens wide enough for the whole circle." (isbug-r109-less-4)
- [x] 2026-12-26 — yes, no note, to "No distance shows when the place is rough or old." (isbug-r109-less-5)

## What it does now
- The map where the water is picked says the main map's own line (`roughPlaceLine`) and opens at the main map's own zoom for it (`roughFixZoom`).
- A saved spot's distance shows only from a place the phone is sure of. The order (nearest first) is kept. When the map gets a sure place, the
  distances come; the phone is not asked a second time.

## Acceptance
- "(T2038)" in `app/packages/ui-native/src/add/AddSpot.test.tsx`.
- Not tried on a phone: part of the phone pass (location allowed, "Precise" off).
