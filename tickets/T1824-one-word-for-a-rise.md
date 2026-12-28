# T1824 — One Conditions page said "Rising" and "Little change expected" of the same gauge

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1824 | "Rising" over "Little change expected" for one gauge | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt r12-contradict-1, 2026-12-22. 25 of 367 gauges could do it that day (Little Qualicum River, under Change).

## What was wrong
The page's headline says "Rising" from 1.25 times today's flow. The feed calls a gauge's run steady until it moves by its own, wider limits,
and the gauge's line repeated that: "Little change expected."

## What changes
The gauge's line, the note of its models and the shared gauge card use the headline's limits (`saidDir`): "Rises to about 55% more than
today's flow by Thu ...". The feed is unchanged.

The text is one short sentence now, for the gauge and for the spot, with the rest under "More details" (`core/src/changeWords.ts`). The
gauge's sentence names the day of the most or least water. The spot's has no day: it is worked out from nearby gauges. The chart's key says
"Both together" for the joined line. A gauge from an old feed, with no joined change, keeps a line for each forecast.

## Owner
- [x] 2026-12-23 — Should both lines say the same? (findings page, isbug-r12-contradict-1) "yes"
- [x] 2026-12-23 — His comment on the picture: "the text here is very long maybe we should make it smaller and collapsed and have it open".
- [x] 2026-12-23 — Short line or rows? (q-words-57) the short line: "i like the idea of short bu tthos ewords are really bad". And, for all
  words: "confusing way to say it. everythign should be written as if esl is using it".
- [x] 2026-12-23 — Which words? (q-words-64) A: "On Friday the river has the most water: about 60% more than today."
