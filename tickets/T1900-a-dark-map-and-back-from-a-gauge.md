# T1900 — The open map turns dark whole, and Back from a gauge comes to the gauge

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1900 | The open map turns dark whole, and Back from a gauge comes to the gauge | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r34-fresh-1, r34-fresh-3).

## What was wrong
- The phone turned dark while the map was open: far out, the land stayed pale green under dark lines. `restyleForTheme` added the new theme's own
  layers and never took away the old one's (the light map's land cover). Web map only: the phone swaps the whole style.
- A gauge's own page, reloaded or opened from a link, then Back: the map stood at Chilliwack, the start place.

## What changes
- A layer that only the old theme draws is removed at the switch, and comes back at the switch back.
- A page that starts on a gauge's own page puts the map behind it at that gauge (`landOnGauge`), web and phone.

## Owner
- [x] 2026-12-24 — Are these bugs, and may they be fixed as the cards say? Yes, to both, on the findings page.
