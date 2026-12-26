# T1845 — In freezing weather the app called ice high water

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1845 | In freezing weather the app called ice high water | IN PROGRESS | — | the pull request |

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

## As built
- `iceGate` (`app/workers/feeds/src/gauges/publish.ts`) reads every entry the index writes. The higher of its two ranks decides.
- The mark stays for a day without a measured temperature, and until the water is above 1 °C: one failed request must not ring an alert.
- The rank-drop guard of a run does not count these gauges: a cold night takes many ranks at once.
- A forecast that is put on the reading (COFFEE) has the same error: its days go too. The other models' days stay, and the change keeps its ratio.
- `obs.json` names these gauges (`ice`): an alert against past years waits there. An alert on the angler's own number goes on.
- The map draws no dot for such a gauge, as for one with no rank today.
- Not checked: how many gauges it is on a given day after this rule. It needs one run of the staging feed.

## Not here
- The week before a saved spot, and a visit stored in the past, rank the day's average themselves (`data/src/spots/leadup.ts`, `dayFlow.ts`): no
  file says which past days had ice. They can still call ice high water.
- A watershed's forecast row leaves out its iced gauges. Where all are iced it says "no reading now".

## Owner
- [x] 2026-12-23 — Is it a bug that rivers with ice say "Far higher than normal"? (r18-gauge-2) yes
- [x] 2026-12-23 — What should the app say at a gauge in ice water: no rank and why (A), the rank with a warning (B), or as today (C)?
  (q-words-66) "A: Do not say high or low".
