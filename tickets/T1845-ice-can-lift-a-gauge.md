# T1845 — In freezing weather the app called ice high water

Status: IN PROGRESS — the look is built, waits for the owner's pick; the feed's side is not built

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1845 | In freezing weather the app called ice high water | IN PROGRESS | — | the pick, the feeds worker's `ice`, the gauge page, tests, the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, round 18 (r18-gauge-2), confirmed by the owner on the findings page.

## What is wrong
Ice lifts the water at a gauge, and the live flow is then worked out as if there were no ice. The Kicking Horse River at Golden showed 14.9 m³/s; in past
winters it was 7.2 at the same level. On the staging feed of 2026-12-23, 47 of 425 gauges stood in water of 0.5 °C or colder and read high (flow rank 0.75 or more).
The source file does not mark ice.

## The plan (option A)
- The feeds worker writes `ice: true` and no rank (now, or from a forecast scaled by the reading) where the water is at 0.5 °C or colder and the flow ranks 0.75 or more.
- The app shows the number and "Ice can make this reading too high." The gauge counts for nothing in an estimate. Where none is left: "Ice can make the
  gauges here read too high. So the app does not say if the flow is high or low today."
- Pictures of A, B (rank kept, sentence added) and today: project files, `bug-fixes/shots-T1845/`.

## Owner
- [x] 2026-12-23 — Is it a bug that rivers with ice say "Far higher than normal"? (r18-gauge-2) yes
- [ ] 2026-12-23 — What should the app say at a gauge in ice water: no rank and why (A), the rank with a warning (B), or as today (C)?
