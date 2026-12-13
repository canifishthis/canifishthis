# T1561 — Conditions: Flow and Level are chosen on the chart, so it is hard to tell which one the card is showing

Status: OPEN — 0.12.0 rc.3 proposal (owner 2026-12-13; options are built behind a temporary switch, he picks)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1561 | the card makes clear whether it shows Flow or Level: headline, map and chart together | OPEN | #886 | owner picks an option; then remove the switch |

Source: the owner's last paragraph on T1560's panel-map picture (below). Today the Flow | Level choice sits in the chart box, while the
headline ("the estimate"), the map and the forecast read as the same thing; the headline is ranked in Flow whatever the chart shows
(T971, "Flow leads, Level auxiliary", owner 2026-11-10; Level only where no gauge answers in Flow), so a reader who taps Level on the
chart may expect a Level headline and a Level map.

## Work
Whole options in the app behind a temporary switch (`?flowLevel=a|b|c`, default today), shot from the real screen (AGENTS 34d);
the owner picks one; the switch and the others are then removed. No new words are decided without him.

## Owner
- [ ] 2026-12-13 — Which option makes clear whether the card shows Flow or Level? (A, B, C or today; pictures in the chat)
- [x] 2026-12-13 — "One last thing, there is some tension currently between level and flow. They do both have different maps and different forecasts/headlines, yet they're selected on the chart, which makes it have a tension that is hard to know which one you're currently on. It would be nice to have some proposals in which we try to work this out a little bit and make it play nicer as an overall UI." (2026-12-13, on T1560's panel-map picture). Build: proposals first.
