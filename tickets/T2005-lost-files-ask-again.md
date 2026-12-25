# T2005 — A lost file is asked for again on the maps, a gauge and the watershed days

Status: IN PROGRESS — on `fix/T2005-lost-files-ask-again`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2005 | A lost file is asked for again on the maps, a gauge and the watershed days | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r81-twin-4, r82-lost-1, r82-lost-2, r82-lost-4. On a weak line one file is lost and the browser never says "offline", so nothing asked
again until a reload. The Rules map has had a timer for this since T1748, a lost salmon file since T1972.

## Owner

- [x] 2026-12-25 — isbug-r82-lost-1, on the findings page: "The page asks again by itself and gets a “Try again”. It shows no map while it does not know the
  place." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r82-lost-2: "Both maps ask again by themselves, as the Rules map does, and get a “Try again”. The page of a gauge gets it too." →
  **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r82-lost-4: "“The app could not get the live readings”, the words that the gauge box already has." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r81-twin-4: "It says that the record did not load, and it asks again by itself." → **"Yes, fix it"**

## What changed
- `useRetried` (T1748: after 15 s, 30 s, 1, 2, then every 5 minutes, only at the front and online) now also serves: the colours and the days of the
  Conditions map, the watershed in view, a water's own days, the run timing, a gauge's page, a gauge's past years and a water's Map.
- "The app could not load the gauges for this water" goes by itself too (found by the bug hunt's try of the joined fixes).
- "Try again": in the days of the Conditions map (it asks for the days, their watershed and the colours), in the line over the Runs map, on a gauge's
  page, under a gauge's chart, and on a water's Map.
- A water's Map draws no map until it knows the place: while it reads, the plain box with "loading"; when a file is lost, an empty box. If the
  part of the river could not be read, the Map says so; it took the river's first part before.
- The watershed's line under a water's Conditions says "… watershed. The app could not get the live readings." (`BASIN_DAYS_WORDS.unread`).
- A gauge whose past years were not read has no "Too new to say if this is high or low." It says "The app could not load the past years of this gauge"
  (`NET_WORDS.part.pastYears`; Claude's words, a proposal).
- A fault of the release itself (a part with no frame, a file that refuses) is not asked again: the answer would be the same.

## Checked
`T2005.lost-files.render.test.tsx` (every hook: asked after each wait, then left alone; Try again asks at once), `WaterMapView.test.tsx` (no map of
another place, then the water's own). Not on a phone.

## Test on the Mac
Line 42 of `T1600-files/cloud-mac-checks.md`.
