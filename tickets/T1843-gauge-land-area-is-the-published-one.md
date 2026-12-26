# T1843 — The estimate printed a modelled land area as a fact

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1843 | The estimate printed a modelled land area as a fact | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt (r21-facts-1), confirmed by the owner on the findings page.

## What was wrong
Under an estimate, the gauge at Hope said "60,356 km² of land drains to this gauge". Environment Canada says 216,600. The number was the model that
weighs one gauge against another. 227 of 419 gauges showed less than two thirds of the published area. The spot's own line had the same model
("1,369 km² of land drains to this spot" on the Hyland, r12-contradict-3).

## What changes
- A gauge's line says the published area (`gauge.area_km2`, carried on the route as `landKm2`), and nothing where none is published.
- The spot's line says no area at all. No published number exists for a spot, and the owner said of T1517 "dont need drainage area".
- The weights keep the model: no estimate changes.

## Not here
Facts count only the B.C. side of a watershed (the other half of r12-contradict-3): a data build.

## Later
"2.0 times different in size" beside a gauge still compares with the model's area, not the published one (it is the figure the weights use).

## Owner
- [x] 2026-12-23 — Is it a bug that the estimate says a wrong land area for each gauge? (r21-facts-1) yes
