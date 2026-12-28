# T2016 — With Imperial chosen, every size and height has feet or inches

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2016 | With Imperial chosen, every size and height has feet or inches | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 110, r110-units-1 to -5.

## Why
A person who chose Imperial found five places with metres or centimetres only.

## Built
| place | now | how |
|---|---|---|
| A stretch closed to all fishing (Lynn Creek) | "200 m (656 ft) upstream of and 150 m (492 ft) downstream" | the screen writes the units after `closedWithSalmon` and `closeForFinfish` (`WaterScreen.tsx`) |
| A size with no space ("15mm", "200m") | "less than 15mm (0.59 in)" | `withImperial`: the space may be missing, but only where the number starts a word, so an id or a link is never changed |
| The ends of a part on Conditions and Map | the same as on Rules: "100 m (328 ft) downstream" | `useWaterPlace`, `WaterMapView`; a satellite map saved on a phone keeps the name in metres, because it is compared later |
| Falls and dams: the list on Facts and the sheet of a tapped mark | "25 m · 82 ft high" | `heightWords(m, units)` |
| The Glossary | "any rainbow over 50 cm (19.7 in)" | `GlossaryPage` |

With Metric chosen nothing changes.

## Checked
- Every rule set of the release r-82fc4a03690c (2,047 pages) and the text of its salmon files: each size with no space got the right figure, no
  id was changed, and a text put through twice stays the same.
- In the web app on staging data, Imperial: Lynn Creek at 390 px; Campbell River at Strathcona Dam on Conditions, Map and Facts, and the Glossary, at
  320 px.
- Not checked: a real phone, larger text. The Little Qualicum gear line was checked in the data, not on the page (closed to salmon now).

## Not changed
Flow, level, alerts, the map scale and distances along a river stay metric (T1458).

A live notice about part of a river ("From … to …", `inSeasonWhere`) still says metres only. Found in the review of this change, so it waits for the
owner's yes, like every new bug.

## Owner
- [x] 2026-12-26 — isbug-r110-units-1 to -5, on the findings page: yes to all five (no note).
