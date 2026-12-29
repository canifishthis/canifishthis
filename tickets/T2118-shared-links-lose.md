# T2118 — A shared link and its pictures say what the sender saw

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2118 | A shared link and its pictures say what the sender saw | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: both apps

Source: bug hunt y3-4, y3-2, x6-1, y3-3 and y3-1, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page, for all five: "the warning comes along", "the link keeps the date, and says so when that day has
  passed", "Forecast: not sure", "Closed at some hours.", "show both before the friend adds the spot" (the parking point and the clarity).

## What was wrong
- A spot from a friend's link knows its gauge and not that the gauge is on a much bigger river: a visit on Railroad Creek showed the Lillooet's flow.
- A shared forecast day was "4 days from now": opened two days later it showed another day.
- The shared picture of a gauge said "rises to 3×" where the app says that it is not sure (92 of 421 gauges on 2026-12-29).
- The text for search engines and link previews said "Open Jun 15–Mar 31" of 222 waters and nothing of the hours when nobody may fish.
- A spot's link holds its parking point and the clarity of its visits; the website's page and the app's question showed neither.

## What it does now
- A spot's link says that the water is much smaller than its gauge's river (`s: 1`). The app that adds the spot keeps the release's own sentence with the
  gauge, and each visit's record shows it, also under a plain reading. The estimate from several gauges is still not in a link.
- `forecast=2027-01-02` in place of `horizon=4`. A day gone by opens on Now with the line of a passed day. Old links and Change read as before; the app
  of 1.0.0 does not know the key and opens on Now.
- The gauge's picture says "Forecast: not sure"; every picture is drawn again once (`CARD_REV`).
- "Closed at some hours." after the open days, read from the stored year (`closedSomeHoursInYear`); a build whose text leaves it out stops.
- Parking and clarity stand on the page and in the app's question, in the words the app has for them.
- Left: the privacy page says "its place, name and note" and does not name the parking point; its words are the owner's.

## Acceptance
- [x] `share`, `sharedSpot`, `spotShare`, `spotPage`, `description`, `model` and `cards` tests.
