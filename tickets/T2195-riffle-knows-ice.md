# T2195 — RIFFLE knows when a gauge stands in ice

Status: IN PROGRESS — the pull request, and the new bundle on staging before it is merged

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2195 | RIFFLE knows when a gauge stands in ice | IN PROGRESS | | The new `bundle.zip` on staging, the merge, and a staging deploy of the feeds worker the same day |

Release: this release
Affects: both apps

The owner, 2027-01-02: "Riffle should get ice in 1.1.0."

## Why
Ice lifts the water, and a gauge's flow is worked out from its level as if there were none. On two in three ice days the reading is over 25 % too high, and RIFFLE started
from it. Water Survey corrects its record months later; the step learns from that.

## What changed
- `pipeline/gauges/riffle/ice.py`: the chance of ice at each gauge from the last weeks of cold, the reading and its usual season of ice; from 0.3 on the forecast moves towards
  the real flow, from 0.7 on in full, with a range and a chance of high water of its own. Gauges told by level stay: the level is real. None in June to August.
- A row says `ice`. `shared.npz` has RIFFLE's days from before the step, so that SILT and the dam trees go on from the same readings as their past days. A dam gauge in ice has no warning and no range.
- The worker keeps RIFFLE beside a gauge that it marks as iced only if the row says ice too, counts nothing from the reading there, and leaves those rows out of the daily check and the scores. Where
  the app does not take the gauge to be in ice and the two stand far apart, the forecast has the mark `far`, as any other.

## Tested
Winters held out in turn. Autumn 2022 to 2025, days 1 to 5, 231 gauges, four runs a day, days with ice:

| | before | now |
|---|---|---|
| within 25 % of the corrected flow | 45 | 62 |
| right group (low, normal, high) | 52 | 65 |
| "high" when it is not | 30 | 8 |
| over twice too high | 27 | 6 |

Days without ice where the step still saw a chance of it: within 25 % 83 instead of 86. Range: 82 of 100 days inside. Days 6 to 9 were learned and checked on the forecasts of 2019 to 2022 only.

Independent review done, its points fixed.

Not tested: gauges in ice that have sent nothing for a day or more, dam gauges by themselves, and what SILT should make of ice.
