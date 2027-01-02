# T2206 — SILT's level on the lower Vedder and the Squamish follows anglers' reports

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2206 | SILT's level on the lower Vedder and the Squamish follows anglers' reports | IN PROGRESS | | The new bundle on staging (the owner), after this is merged |

Release: this release
Affects: both apps

Source: the owner, 2027-01-02, on a card with the scores: "Both rivers" (lower Vedder and Chilliwack read twice as cloudy, the Squamish main stem 30 % clearer).

## What changed
- SILT adds a fourth part to a stretch's answer, after the trees: `level`, out of the bundle (`pipeline/gauges/silt/model.py`). None in the bundle: as before.
- The new bundle (version 2027-01-02b) differs from the last one in that table alone. Seven stretches change: the Vedder River, the Chilliwack piece from km 0 to
  11.5, and the five Squamish pieces that start below km 36 (the last one ends at km 49.5).

## Why
Against 633 anglers' reports from 2012 to 2026, SILT ranks the days well but lies off in level. Forecasts a day ahead, on reports from 2016 to 2026:
with x 2 it tells 65 of 100 dirty days on the lower Vedder, 23 without, and calls 6 of 100 clear days dirty, 0 without (204 reports). With x 0.7 it
calls 20 of 100 clear days on the Squamish dirty, 47 without, and tells 87 of 100 dirty days, 94 without (147 reports).

## Limits
- It is the line between an angler's "clear" and "dirty", not a measured turbidity, and most reports come from one shop.
- The Chilliwack above km 11.8 stays as it was: anglers find it clear above the slides, and its next piece (km 11.8 to 23.4) lies on both sides
  of the upper one (Ranger Run). So the map can show a border at km 11.5.
- How sure SILT says it is does not change on the seven stretches.
- A bundle made anew from the samples has no `level` until it is added again.

## Test
`pipeline/tests/test_silt.py`: the factor holds on the finished NTU, and the trees see the same inputs as without it.
