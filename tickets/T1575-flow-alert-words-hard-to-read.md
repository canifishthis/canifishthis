# T1575 — Flow alert notification: the words are hard to understand

Status: IN PROGRESS — owner 2026-12-14 (phone, Pixel, rc.3 build); built, PR open; left (Claude): PR merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1575 | Flow alert notification words hard to understand | IN PROGRESS | fafd5cadf | PR merge; phone read-back of the shade not done (no real crossing in 25 min on Capilano; owner step: none) |

Source: owner 2026-12-14, screenshot of an Android notification: "Capilano River: flow alert" / "Capilano River at Canyon
crossed above the level lower than 8 days in 10 for Dec 14 — 12.5 m³/s at 14:15 PT." Owner: "This is hard to understand".

## What is there
`alertNotification` (app/packages/core/src/alerts.ts) builds it: `<station> crossed <above|below> <line> — <reading> at
<time> PT.`; a percentile line reads through `levelName(pct)` ("the level lower than 8 days in 10") + "for <day>". Two
comparisons in a row ("above" + "lower than") make one sentence hard to read, worst for an English-second-language reader
(memory app-words-plain-for-esl).

## Work
Plain words: what happened (went up / went down), the reading now, and what the line means, in short sentences. Keep only
what the gauge page shows. Options to the owner (34d), shot from a real notification on the phone; tests in
`alerts.test.ts` and `notify/check.test.ts` follow the pick.

## Owner
- [x] 2026-12-14 — words: picked "A: now + plain compare (Rec.)": title "<water>: flow went up" (or "went down"); body
  "Now 12.5 m³/s (14:15 PT). That is higher than on 8 of 10 days for Dec 14. Gauge: Capilano River at Canyon."; a set
  number: "Now 55 m³/s (12:15 PT). That is above your line of 50 m³/s. Gauge: Vedder Crossing."
- [x] 2026-12-14 — release: "Yes, rc.3 (Rec.)".
