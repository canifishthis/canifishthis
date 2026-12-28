# T1850 — A level alert could ring at each high tide

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1850 | A level alert could ring at each high tide | IN PROGRESS | — | the pull request, then the Mac's `clim.json` (T1827's `tidal` list) |

Release: this release
Affects: both apps

Source: the second reading of T1827, confirmed by the owner on the findings page (q-bugs-8).

## What was wrong
On the lower Fraser the tide moves the water level by a metre or more, twice a day. A level alert was checked against one moment of the tide.

## What changes
- `obs.json` carries the level averaged over the last tidal day (24.84 hours) of each such gauge (`tidal`, the same `tidalMean` as the page's rank).
- The alert is checked against that average. Its notice says so: "The average of the last 25 hours, high and low tides together, is 2.10 m."
- With less than a day of readings nothing is judged, and the gauge is not called silent.
- An alert made before this, or whose side was set from the reading in the form, starts again on the first average. That change never rings.

- The alert's form says so under the line: "The tide moves the water here. So this alert uses the average of the last 25 hours, high and low tides
  together."

A feed from before this has no `tidal`: alerts then work as before.

## Owner
- [x] 2026-12-24 — Is it a bug that a level alert rings with the tide? (q-bugs-8) "Yes, fix it".
- [x] 2026-12-24 — The new line in the form (above) and the notice's: are they right? "The average of the last 25 hours, high and low tides together, is 2.10 m." Yes to both lines, on the findings page (q-words-76): "This is good but make sure it is clean like using a Boolean or
  something". It is one: the release marks the gauge `tidal`, true or false (`gauge.tidal`), and the alert notice carries `tidal: true`.
