# T2020 — When the phone loses its place, the map stays and says so

Status: IN PROGRESS — built as the owner picked, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2020 | When the phone loses its place, the map stays and says so | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r92-here-3. Following at the Vedder River, good to 8 m, the phone lost GPS and answered from a cell tower, good to 3 km: the map slid 5 km to a field, at
the same close zoom, with a sharp dot and no word.

## Owner
- [x] 2026-12-25 — isbug-r92-here-3, on the findings page: "The map goes out until the whole circle shows, and says: “Your phone placed you only to about 3 km”."
  → "Yes, fix it", with the note "We should make this cleaner both seem like bad options "
- [x] 2026-12-25 — q-words-137, what the map does when the phone loses its exact place: "The map stays, with a grey dot and one line" (looks with a
  picture on the All findings page; no note). The line he was shown: "Weak signal. You were here at 4:52 p.m. PT."

## What it does
- A rough reading (over 100 m) after a sure one, with the sure place within twice the reading's own accuracy, says nothing new. The map and the dot stay at the sure
  place, the dot and its circle turn grey, and a line says "Weak signal. You were here at 4:52 p.m. PT." The next good reading ends it.
- Further off than that, the reader has moved: the rough place is shown as one, and a map that follows goes out to its whole circle, as a press does (T1957).
- The same with following on or off. The line put away does not come back for the same loss.
- "Twice" is Claude's number: a phone's accuracy is a two-in-three figure, twice it about 19 in 20.

## Checked
Tests of the hook, the rule and the dot's colour. In Chrome on staging data with a stand-in for the location, all three looks. Not on a phone.

## Test on the Mac
Line 50 of `T1600-files/cloud-mac-checks.md`.
