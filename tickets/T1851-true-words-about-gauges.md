# T1851 — The Conditions page said things about gauges that are not true

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1851 | The Conditions page said things about gauges that are not true | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r26-gauge-1, r27-cond-1 to -4, r28-words-1, r28-words-3).

## What changes
| Bug | The page said | It says now |
|---|---|---|
| r26-gauge-1, 30 lakes | "No gauge on this water" under "This lake has its own gauge" | "1 gauge on this water" |
| r27-cond-1, 45 rivers | "This water has no gauge." | "This river has a gauge, but not one that fits this part." with a row that opens the river at that gauge |
| r27-cond-2, about 150 creeks | "The nearby gauges do not agree", with one gauge | "The nearby gauges are not a good enough match." and no "used for the estimate" |
| r27-cond-3 | "There is no gauge at this spot." beside a gauge | the sentence is gone |
| r27-cond-4, 14 waters | "No gauge on this water", but its gauge measures the level | "The gauge on this water measures level only" (or flow only) |
| r28-words-1, 131 named waters | "No mapped river joins this gauge to this water" | "08MH001 is on Chilliwack River, downstream of here, about 13 km away." |
| r28-words-3, 69 waters | the same words twice, "From ... to ..." | "At its highest, about 5× today's flow, and still less water than on almost every day on record." |

With two gauges the second line is "This river has 2 gauges, but none that fits this part." Only gauges that report now are named.

## How
- `ownStations` (`packages/data/src/sql/shared.ts`): the release's "own gauge" mark speaks for the gauges of the panel only; any other gauge is
  placed by the water it stands on.
- `gaugesOnWater(section)` is new on the data source: every gauge on the section's own water, whether it may speak or not.
- The refusal `poor-match` is new in `trust.ts` and in `pipeline/gauges/consume/panel.py`: the gauges agree, or there is one, and its river is too
  unlike this one. `too-uncertain` stays for gauges that disagree. No estimate changes.

## Left as it is
A saved spot's record still uses the plain "no gauge" sentence (`SPOT_RECORD_WORDS.noReading`).

## Owner
- [x] 2026-12-24 — Are these seven bugs? Yes to each on the findings page. The words are the ones the cards showed, but for one: the card of
  r28-words-3 said "lower than almost every day on record"; the page says the app's agreed "less water than on almost every day on record".
