# T1517 — the spot estimate says its rank once, not twice

Status: IN PROGRESS — left (Claude): device pictures of the Estimate card's Rank / Sure / From rows, on rc.3; merged #732 #803 #814

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1517 | Conditions' "Estimate for this spot" card: one sentence for how it ranks against past years, not two | IN PROGRESS | PR #814 | Claude: device pictures of the Estimate card's Rank / Sure / From rows, on rc.3 |

Source: owner 2026-12-09 (0.12.0 Play internal, Chehalis River Conditions, Flow · Now), verbatim: "Double of same sentence
here". The card read:
- "Higher than 9 days in 10 at this time of year. The app is fairly sure of the estimate. The estimate comes from 2 nearby
  gauges." (`app/packages/core/src/conditions.ts:762`)
- "Higher than 8 to 9 days in 10 for early December · 364 km² of land drains to this spot" (`conditions.ts:778-788`)

Both say the rank, and they disagree a little (9 vs "8 to 9"): one is the estimate's middle, the other its range.

What to do:
1. One rank line: the range (or the middle) said once, then how sure, then where it comes from; the drainage area kept as
   its own small fact. Plain short sentences (app words plain for ESL).
2. UI change: 2-3 wordings built in the app and shot (AGENTS 34d, ui-change skill); the owner picks. Web and phone.
3. A test that the card never says "days in 10" twice.

## Owner
- [x] 2026-12-10 — Estimate rank (Q27: A middle number once / B range once / C rank then labelled rows) → "dont need drainage area. i like the fact strucutre but i want it in plain concise text instead all the sentences were too long". C's labelled rows, in short plain words, without the drainage area; the wording comes in round 2.
- [x] 2026-12-10 — Estimate wording (Q38, round 2: A rank line + 2 rows / B app sentence + 2 rows / C three rows) → "C: three rows". C: rows Rank, Sure, From; no drainage row.

## Built (0.12.1 sweep, lane L3)
the estimate card says Rank / Sure / From as three short rows, no drainage row (core `estimateRank.ts`); Change keeps its two lines.
