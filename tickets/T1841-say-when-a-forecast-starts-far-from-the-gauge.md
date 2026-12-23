# T1841 — A forecast that starts far from the gauge's reading looked as sure as any other

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1841 | A forecast that starts far from the gauge's reading looked as sure as any other | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, round 19 (r19-gauge-1), and the owner's ruling of 2026-12-03 (`OWNER-UNFILED.md`), never built.

## What was wrong
The Centre's CLEVER and ELF models are not put on the gauge's own reading. At some gauges they stand 1.5 to 8 times away from it. The page then said "Little change
expected" and "The app is fairly sure of the forecast", and beside it "Far lower than normal from Thu 24".

## What changes
- The feeds worker marks a station's change `far` where a model it is made of, and that is not put on the reading, stands 1.5 times or more above or
  below the reading now (`FAR_START_RATIO`, in `pipeline/gauges/feed/policy.py`). No rank and no forecast changes.
- The gauge's Change block says: "The app is not sure of this forecast. It starts far from today's reading."
- A spot says the same under a day ahead and under Change, where gauges like that make half of its answer or more. "Fairly sure" is then not said, and the row "Sure" reads
  "Not much".
- On the staging feed of 2026-12-23, 09:05Z, 67 of 367 gauges with a forecast get the mark; at 54 of them the page said "Little change expected".
- An app of today reads the feed as before; a feed of today draws the new app as before.

## Owner
- [x] 2026-11-28 — What to do where CLEVER starts 6 to 8 times below the flow? 2026-12-03: "Mark low-confidence (Recommended)"
- [x] 2026-12-23 — Today it is at 39 gauges, from the first day. Say that the app is not sure? (q-bugs-7) "mark", with the words above
