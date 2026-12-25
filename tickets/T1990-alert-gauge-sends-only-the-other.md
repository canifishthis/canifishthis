# T1990 — An alert says when its gauge sends only the level, or only the flow

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1990 | An alert says when its gauge sends only the level, or only the flow | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r70-ring-2).

| what was wrong | fix |
|---|---|
| an alert on the flow of a gauge whose flow sensor stands in ice said "gauge not reporting", on a day the gauge sent its level (18 gauges that day) | the check also looks at the other quantity (`otherOf` in `evaluateAlerts`), and the row and the notice after a day say it |

## Owner

- [x] 2026-12-25 — r70-ring-2, new words: "This gauge sends no flow now, only its water level." Yes.

## Notes

- Proposals, not seen by the owner: "This gauge sends no water level now, only its flow." for an alert on the level; and in the one notice after a
  day, after his words: "So this alert cannot be checked. It is checked again as soon as the gauge sends its flow. Gauge: …"
- The log of the background checks still counts such an alert as "not reporting".

## Test on the Mac

None before the merge.
