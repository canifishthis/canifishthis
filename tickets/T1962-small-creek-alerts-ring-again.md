# T1962 — A flow alert on a small creek rings each time

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1962 | A flow alert on a small creek rings each time | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r70-ring-1).

| what was wrong | fix |
|---|---|
| after a crossing, a flow alert was ready again only when the flow fell 0.05 m³/s under its line. On a small creek that is nearly all the water: it rang once, then not even in a flood | ready again at 2 % under the line (over it, for "below"), with no least step |

## Owner

- [x] 2026-12-25 — Is this a bug, with the fix "The alert is ready again when the flow falls 2 % below the line, not 0.05 m³/s. No new
  words."? Yes on the All findings page, with the note: "Improve UI in alert setting please so clunky".
- [ ] 2026-12-25 — The new look of the alert settings, from his note: ticket T1968, with pictures and one question.

## Notes

- The 2 % is still there against a flow that moves a little around the line. A line at 0 needs the flow to be back at 0.
- Level alerts are as before (3 cm, T1694).

## Test on the Mac

None before the merge, and no phone look: core's tests walk the creek's own numbers.
