# T2008 — The Rules map marks the lakes closed to most anglers 16 and over

Status: IN PROGRESS — built as the owner picked, waits for its merge and the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2008 | The Rules map marks the lakes closed to most anglers 16 and over | IN PROGRESS | — | merge into the data branch; the data build; a look on a phone |

Release: this release
Affects: both apps

Source: Dawson's note on r85-ruled-1, All findings page, 2026-12-25: "Also maybe these lakes should have a special style on map? Like a different
fill type or broder? ".

## Owner
- [x] 2026-12-25 — how those lakes look on the Rules map: "Red stripes with a red border" (his pick on the All findings page, of looks with
  pictures of Dorothy Lake and Idlewild Lake). The same card said: "A creek gets the same colours as stripes along its line."

## What it does
- The book's Youth/Disabled Accompanied Waters (p.4): a lake where most anglers 16 and over may not fish keeps its colour (some people may
  still fish it) and gets red stripes and a red border, on the days that closure stands. The Rules map with Game fish only.
- A closure to everyone (solid red), and DFO's closure of all finfish, win over the stripes.
- A creek gets red stripes across its line, with its own colour between them (Norbury Creek).
- The Key says "Closed to most anglers 16 and over", the same words as the text Google shows, only where the release holds the file.
  The Help page has the same row.
- Not made: the Salmon map (another licence and other rules), and the small dots of lakes seen from far away.

## The data
- A new optional release file, `age-closed` (`pipeline/deliver/age_closed.py`), made by the release step from the very verdicts the red warning
  on a water's page is drawn from. App 1.0.0 passes over a file it does not know (tried for `water-parks`, T1939).
- On the staging release of 2026-12-21: 49 river and lake parts of 22 named waters, 180 bytes. The build stops if the book has angler
  closures and none of them names an age.
- The app reads it with the map's colours, as one answer: if it is lost, the colours are asked for again too.

## Proof
- `test_age_closed.py`; `ageClosed.test.ts` (core and loader); `age-paint.test.ts`; the shared bytes in `app/fixtures/age-closed`.
