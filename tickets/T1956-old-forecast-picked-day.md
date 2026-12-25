# T1956 — An old forecast names its day, and a picked day stays that day

Status: IN PROGRESS — on `fix/T1956-old-forecast-picked-day`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1956 | An old forecast names its day, and a picked day stays that day | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: bug hunt r61-night-1, r65-open-1, r63-dawn-2, r63-dawn-1. All four are in the Conditions page and the visits saved from it.

## Owner

- [x] 2026-12-25 — isbug-r61-night-1, on the findings page: "When the last day of the forecast is past, the big answer goes away. Before that, it
  names the day that it compares with: “less water than on 25 Dec”." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r65-open-1: "The app keeps the date, not “2 days ahead”. When that day comes, the app goes to “Now”." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r63-dawn-2: "Always draw the three buttons. Only the row of days goes away when there is no estimate." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r63-dawn-1: "The app waits 2.5 seconds at most for the flow of that day, and fills it in later. No new words." → **"Yes, fix it"**

## What changed
- **Old forecast.** The forecast's ratios compare with the flow of the day it was written. On a later day every line that said "than today" says "than on
  25 Dec": the gauge's sentences, the estimate's, the row of each nearby gauge, the chart's label and the mark on the map ("0.3× 25 Dec", the short form).
  A rise or fall whose day is past is not told. When nothing is still to come, the forecast is gone: "There is no forecast for this gauge now."
- **Picked day.** The app keeps the day of the pick. Over midnight "Sun 27" stays "Sun 27", and on Sunday it is "Now". "Change" stays as it is.
- **Three buttons.** Flow, Level and Change are drawn whatever the card cannot answer. Only the row of days goes.
- **Visit of an earlier day.** The daily flow of a past day from our own server has the same 2.5 seconds as the other asks. These asks come one after
  another, so once our server has missed one, the next ones of that save get half a second each. The refresh fills the visit in later. A flow record that
  missed its time was stored as "not published" and could stay so; now the day waits for the refresh.

## Not changed
- A gauge told as "a big rise, then a fall": when the day of the rise is past, the map and the estimate say nothing of it, though the gauge's own block
  still tells the fall. The feed's list holds one day per gauge.
- A feed too old to say when it was written says "today", as before.
- The weather comes from another server: when it is slow, our own asks keep their full time.

## Checked
- One independent review. Its findings are corrected: a late flow record was settled, three lines still said "today", the day near midnight.
- Whole-string tests of the words, the feed read on each later day, the pick over three midnights, the buttons, and the time limits.
- Not looked at on a phone or in a browser with a real old forecast.

## Test on the Mac
Line 48 of `T1600-files/cloud-mac-checks.md`.
