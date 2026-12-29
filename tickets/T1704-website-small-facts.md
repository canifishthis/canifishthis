# T1704 — Four small wrong things on the website's region and gauge pages

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1704 | Four small wrong things on the website's region and gauge pages | IN PROGRESS — merged, in v1.1.0-rc.2 | 78c8e6c4d | 1.1.0 in production |

Release: this release
Affects: web app

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row; no notes on them).

| hunt ref | what was wrong | now |
|---|---|---|
| website-6 | a region page's search missed "dicks brook", a curly apostrophe and "BB creek" | apostrophes and full stops count for nothing |
| r6-twins-3 | a gauge page said "-0°C" and could be a degree off the app | every weather figure is the app's own (`weatherFigure`) |
| website-7 | with only a rough water the button named that water but opened the gauge | it says "Open this gauge in the web app" |
| r4-tidal-4 | Nitinat Lake's text for search engines promised the B.C. synopsis's limits | it says which rules apply |

The website's other bugs touch files that PR 1151 changes, so they come after it (T1705).

## Words. Dawson, 2026-12-22, on the card with the list of small new words: "Use them all"
- "Open this gauge in the web app": no gauge page needs it today.
- "Tidal water: the federal (DFO) tidal fishing rules apply." in a wholly tidal water's search description.
