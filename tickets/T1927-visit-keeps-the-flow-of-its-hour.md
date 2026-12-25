# T1927 — A visit keeps the flow of its own hour

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1927 | A visit keeps the flow of its own hour | IN PROGRESS | — | the pull request; a visit written down in the evening, on a phone (phone pass) |

Release: this release
Affects: mobile app

Source: bug hunt round 73, card isbug-r73-season-1 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r73-season-1: "When the visit was more than an hour ago, the app takes the reading of that hour from the same
  gauge. Visits that are already saved are put right in the same way, because the right number is in their table."

## What was wrong
A visit of today always took the gauges as they read when it was saved. On the Gold River on December 23 a visit of 8:00, saved at 21:30, said
127 m³/s over its own table, which said 39.3 at 8:00. The list and "days like your visit" used the evening's number too.

## What it does now (`packages/data/src/spots/hourFlow.ts`)
- A visit more than an hour old takes, from the same gauge's last 72 hours, the reading nearest the visit, at most an hour from it. Its place for
  the time of year is worked out from the gauge's own range for that day. The gauges of the panel are read the same way.
- When the gauge has no reading near that hour, no number is kept. The day's mean fills it later, as for a visit saved with no signal.
- A visit already saved is drawn at once with the flow its table holds, and the next refresh writes it, with its place for the time of year.
  - Its gauge panel is read again for that hour while the feed holds it (72 hours). After that the panel is kept, because a new visit to the
    spot is read through its list of gauges, but it is no longer shown (`panelLate`).
- A saved visit whose table has no flow for its hour stays as it is: nothing says what the right number is.
- A gauge that measures only the water level: a new visit takes the level of its hour. A saved one stays, because the table holds flow only.

## Not checked
- A phone. The numbers were tried with invented readings, not on a live storm.
