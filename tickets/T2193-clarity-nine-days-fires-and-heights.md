# T2193 — Clarity for nine days, with burned land and rain in the valleys

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2193 | Clarity for nine days, with burned land and rain in the valleys | IN PROGRESS | | The new bundle on staging (the owner), only after the app and the worker can read `z` in the places file (the map's own pull request) |

Release: this release
Affects: both apps

Nothing an angler sees changes: no screen asks for clarity yet.

Source: the owner, 2027-01-02: "Why in the trial app does cheakamus not have dirty water after rain rise?" and "where foret fires have happened the way ground soil abosorbs is different".

## What changed
- Clarity reaches nine days, as far as the flow forecast. On past forecasts the ninth day still beats the usual level of the season. The trial's rise came on day 6, past the old four.
- Rain is told from snow at the height of the land, not of the weather map's 25 km cell, which read rain in the lower Cheakamus valley as snow.
- Where land burned in the last five summers the usual level is higher, on stretches with no samples of their own.
- The places file says from which zoom the map draws each stretch (`z`), for the drops. A bundle without the new tables still runs, without these two.

## Tried and left out
Rain on the small creeks close to a stretch, counted by itself: nothing gained on 8,939 lab samples.

## Limits
- The height alone changes little in the scores (within chance). It is in because it is right and costs nothing.
- In winter storms the Cheakamus is told coloured above Culliton Creek nearly as often as below it. Anglers see it clearer above. No winter samples were found there.
- The fire effect rests on 15 places with over 10 % burned in five years; in seven with samples before and after a big fire the water ran 1.8 times as muddy after, against the estimate.
- A bundle knows the fires up to the summer before it was made.

Scores: `docs/runbooks/silt.md`.

## Test
`pipeline/tests/test_silt.py`, `test_riffle.py`, `core/src/riverClarity.test.ts`. A live run on the data of January 1, 2027. Not run as the GitHub job.
