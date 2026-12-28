# T1861 — The Runs map says that its dates are when fish leave the sea

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1861 | The Runs map says that its dates are when fish leave the sea | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page (r22-fish-2).

## What was wrong
The dates of the Pacific Salmon Foundation are the days when a run comes into fresh water from the sea. The app said "In the water now" on those
days and "A run here, not now" on the others. Far inland that is wrong: 300 km up, the most coho spawn about 54 days after those dates. On the
Quesnel River in early November the map said "not now" while the coho were there.

## What changes
Only words. The dates and the colours stay (Q180: the Foundation's curve is the main one).
- Key of the Runs map: "Coming in from the sea now, or counted here", "A run here, not coming in now", and under the rows "Far from the sea, fish
  get here later." On another day of the slider: "Coming in from the sea on this day, or counted here", "A run here, not coming in on this day".
- A river's page: "This water is about 650 km from the sea. Fish get here later." It stands beside the dates of an opened run, not in the fold.
- The words read aloud for a fish: "Coming in from the sea" or "Not coming in from the sea". Where DFO counted the fish in this stream, those dates
  are the days in the stream, so it still says "In the water Sep 13–17" (`runNowWords`, core `runTiming.ts`).

"on this day" and the words read aloud follow from the words the owner picked; they were not on his card.

## Owner
- [x] 2026-12-24 — Which words should the fish runs have (findings page, q-words-84)? "Coming in from the sea now" (option A, the suggested one).
