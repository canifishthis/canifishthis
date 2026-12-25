# T2020 — When the phone loses its place, the map stays and says so

Status: IN PROGRESS — look A is built, waits for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2020 | When the phone loses its place, the map stays and says so | IN PROGRESS | — | the pick; merge |

Release: this release
Affects: both apps

Source: bug hunt r92-here-3. Following at the Vedder River, good to 8 m, the phone lost GPS and answered from a cell tower, good to 3 km: the map slid 5 km to a field, at
the same close zoom, with a sharp dot and no word.

## Owner
- [x] 2026-12-25 — isbug-r92-here-3, on the findings page: "The map goes out until the whole circle shows, and says: “Your phone placed you only to about 3 km”."
  → "Yes, fix it", with the note "We should make this cleaner both seem like bad options "
- [ ] 2026-12-25 — what the map does when the phone loses its exact place: A the map stays, a grey dot and one line with the time; B the map stays, a grey dot and
  the fish round the bullseye; C the look on the card (`bug-fixes/shots/T2020-options.png` in the project's files)

## What it does (look A)
- A rough reading (over 100 m) after a sure one, with the sure place within twice the reading's own accuracy, says nothing new. The map and the dot stay at the sure
  place, the dot and its circle turn grey, and a line says "Weak signal. You were here at 4:52 p.m. PT." The next good reading ends it.
- Further off than that, the reader has moved: the rough place is shown as one, and a map that follows goes out to its whole circle, as a press does (T1957).
- The same with following on or off. The line put away does not come back for the same loss.
- "Twice" is Claude's number: a phone's accuracy is a two-in-three figure, twice it about 19 in 20.

## Words that are proposals
"Weak signal. You were here at …"

## Checked
Tests of the hook, the rule and the dot's colour. In Chrome on staging data with a stand-in for the location, all three looks. Not on a phone.

## Test on the Mac
Line 50 of `T1600-files/cloud-mac-checks.md`.
