# T2125 — The looks, large text and salmon map picks

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2125 | The looks, large text and salmon map picks | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: mobile app

Source: the looks check of 1.1.0 (2026-12-29), the cards `look-…` on the All findings page.

## Owner
- [x] 2026-12-29 — look-dark-map: Should the dark map look like the New pictures? → "Yes, do it"
- [x] 2026-12-29 — look-large: Do all eight? → "Yes, do it"
- [x] 2026-12-29 — look-edges: Do all three? → "Yes, do it"
- [x] 2026-12-29 — look-spot-day: Should we fix this? → "Fix it"
- [x] 2026-12-29 — look-runs-key: Should the key say this? → "Yes, do it"
- [x] 2026-12-29 — look-runs-chart: Should we change the chart? → "Yes, do it"
- [x] 2026-12-29 — look-key: What should make room for the key? → "Days fold away", with "Maybe only when it needs to?"
- [x] 2026-12-29 — look-zoom: How should the bar at the bottom fit? → "Chosen name only"
- [x] 2026-12-29 — look-runs-year: Which year should the slider mean? → "Keep as now", with "Make this automatic current year". The slider's year is
  the B.C. clock's own (`useRunTiming` `year`), so it moves by itself on January 1. Nothing to build.
- [x] 2026-12-29 — look-speak-words: Should we do these? → "Yes, do it"
- [x] 2026-12-29 — look-speak-change: Should we do these? → "Yes, do it"
- [x] 2026-12-29 — look-first-visit: Should we fix this? → "Yes, do it"
- [x] 2026-12-29 — ui-words-3: Are these seven wordings okay? → yes to all
- [x] 2026-12-29 — ui-water-6v2: How should the Stocked map show lakes with catchable fish? → "A: Small and big"
- [x] 2026-12-29 — ui-water-5v2: Which combined mark, when you are zoomed out? → "A: Two numbers"
- [x] 2026-12-29 — ui-small-3: Should we fix both? → yes to both

## What it does now
- Dark map: a river that rises is a brighter blue, the dotted shore line has a dark line under it, water names are a lighter blue.
- Largest text: the Glossary's letters, More's address and dates, the depth key, the first guide's buttons, the watershed's days and the map's two step
  buttons have the room they need. The step buttons take three lines, also at normal text.
- Edges: the browser is told whether the page is dark (scroll bar, keyboard mark); the boxes for notes, names and coordinates have the ink edge.
- A saved spot with no forecast for any open day opens on today.
- Salmon map, key: far out the rows are squares and it says "One river can colour the whole area. Zoom in to see the rivers."; always "Falls and dams can
  stop the fish." (close: "Tap a water to see."). The same words are in what a screen reader says.
- Salmon map, chart: the bars stand on the slider's line in full colour, and a run in at least a tenth of its areas is 2 to 3 px high at least.
- After a finger's tap the date label goes; the arrow keys show it. Until the runs are loaded the waters are grey. One counted year is "1969".
- Small phones and low windows: an open Key that would show less than 160 px takes the place of the days (or the Runs slider); they come back when it closes.
  With more room nothing changes.
- A phone's browser at 200 % zoom (a window under 280 px): only the chosen tab shows its name, all are said; the open search box takes the whole row; the
  rows of choices wrap, the gauge's field and Facts' boxes fit, and the depth charts' icon stands beside the Key.

- Screen reader: a day chip says its date ("Friday, January 1, forecast 4 days ahead"), a year bar says its closed days, a boundary mark is no second button,
  only the chosen star or drop is "selected".
- Screen reader, when the screen changes: search says "3 waters found" once the typing rests (or "Nothing found with that name.") and "Vedder River, shown on
  the map" after a tap; a page that opens is read from its name; a page, menu or question that closes gives the keyboard back to what opened it, or on a wide
  window to the search field; the calendar, a visit's hour and day, and a map's part steps say the new line; the ⋯ menu and the first tour have the keyboard
  alone while they are up. The words are in `useSay.ts`, the browser's and the phone's ways in `speak.*`.
- Website, first visit: the core file, the shared water file and the database engine (2.8 MB) no longer come before a person opens a water, the bell or
  Salmon; the planned load of the core file once the browser is idle stays, and with Data Saver there is none. The tool that counts this
  (`request-walk.mjs`) runs again: it no longer waits for the map's worker file, and its own server sends `.mjs` as a script.
- Words: "No public access" and "Fly fishing only" in the Key, Help and search dots; the map's Help card says both taps; "Open today until noon" on a spot and in the list
  of parts, where every closure of the day begins at noon; "1 photo could not be added. The others were added."
- A gauge's page never says "rising" with ice. A watershed's list of days says "Normal, forecast unsure" and draws it pale, by the map tiles' own rule.
- Stocked map: from zoom 8 the lakes with catchable fish in the last 12 months have the big mark (in the colour of that stocking) and their name, or a number where two
  marks would touch; every other lake is a small square, one not confirmed a small "?". From zoom 11 every lake has its own badge, and the Key is as before.
- Depth map: every lake with a scanned chart has a mark with its name, blue with depth lines, white without. Before zoom 10 near lakes are one mark with a number for
  each. A tap opens the lake, or zooms in to where the numbers part. The Key names the marks.

## Known limits
- Very small bars of the chart are drawn taller than their true share, as the card said.
- Dark map: the brown of a big fall and the high-flow blue on wide rivers are still under 3 to 1, and the test does not hold them.
- There a tab with no name is about 38 px wide (24 at least), under our 44; the card said so.
- The bell counts a notice for a water that this release does not hold only after a page or the bell was on screen (website only).
- The walk's list and the release's web size gates (`contract.py`) are older than what a tap loads now: the walk still fails on those moments. New gates need
  the owner's numbers.
- A count says how many waters the list holds: it stops at 40.
- On another day than today a part closed from noon says "Open" in the list of parts, as before.
- At 100 % text a very narrow phone (320 px) still cuts a long step at two lines; its full words are said. Above 100 % there is room for three, kept at every water.
- Stocked map: the numbers also stand between zoom 8 and 13, where the Key explains the marks alone; and a big mark's colour is of its last fish of catchable size.
- When only a town is found, its name is said, not a count (no words were asked for that).
- Seen on the web version only, not on a phone; TalkBack and VoiceOver were not heard.

## Acceptance
- A test per item that fails on the old code. `tools/map-contrast.test.ts` holds the dark colours.

Size: M.
