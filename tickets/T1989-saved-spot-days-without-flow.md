# T1989 — A saved spot's next days: no flow it does not know, plain words, buttons that fit

Status: DONE — merged 2026-12-25 (564ac783740, 408b169c49b, PRs 1397 and 1405)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1989 | A saved spot's next days: no flow it does not know, plain words, buttons that fit | DONE | 564ac783740, 408b169c49b | — |

Release: this release
Affects: mobile app

Source: bug hunt round 86, cards isbug-r86-ruled-1, -2, -3 and q-words-126 of the All findings page. Related: T284 (the flow of today used
again), T1476 (the day pane), T1840 (plain words), T1932 (the flood forecast: more days with no estimate).

## What was wrong
- A saved spot at Renfrew Creek said "5.0★ GREAT, 100% similar" for a day whose own river page says "No estimate". The spot used the flow of
  today again and did not say so. Before the visits had stars, the same page did say it.
- "Flow: 15 points higher": nothing says what a point is. A person can read it as 15% more water. Clouds had points too.
- With the largest text (200%), "Parking" came out of its button and touched "Share".

## Owner
- [x] 2026-12-25 — "yes" on isbug-r86-ruled-1. His note: "Still do stars but maybe cap it or something? "
- [x] 2026-12-25 — q-words-126, "What should the stars use on such a day?" → "Only the weather"
- [x] 2026-12-25 — "yes" on isbug-r86-ruled-2, with the words “More water than on your visit”, “Less water than on your visit”, “More cloud than on
  your visit”, “Less cloud than on your visit”
- [x] 2026-12-25 — "yes" on isbug-r86-ruled-3: "With very big text, the buttons stand in rows, one under the other." His note: "Could limit size
  too"
- [x] 2026-12-25 — q-words-132, "How many stars may such a day get at most?" → "4 stars at most", with the line “No flow forecast for this
  day. The score uses weather only, so it gives 4 stars at most.”
- [x] 2026-12-25 — q-words-133, the app compares how high the river is for that date, not the amount of water → “More water for the time of year than
  on your visit” and “Less water for the time of year than on your visit” (in place of the words of r86-ruled-2 for flow)

## What it does now
- A day that no river forecast reaches has no flow in its score: the stars, and the per cent of a spot without stars, come from the weather
  only. The flow of today is never used again for another day.
- The day's card says it at the top: "No flow forecast for this day. The score uses weather only, so it gives 4 stars at most." Such a day never gets
  more than 4 stars (`NO_FLOW_MAX`), so a spot on a water with no forecast at all never does. The low-water model's
  caveat, which this card had lost too, stands in the same place.
- Flow and cloud say which way they differ in the words above. The arrow and "96% similar" stay.
- Map, Parking and Share stand one under the other when they do not fit side by side.
- Words that do not fit beside a factor's name go under it.
- The words of the five day tiles stop growing at 1.3 times, as in every control of a fixed size: at 200% "5.0★" ran over the next tile.
- No other limit was added to the text size: there is one already, all text stops at twice the normal size (`CAPPED_SCALE`).

## Checked
Tests of the words, the score, the card and the buttons. The spot's page drawn in Chrome with real staging data, at 100% and 200% text. Not
checked: a real phone (cloud-mac-checks.md).
