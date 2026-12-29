# T2082 — A storm forecast says a rise before the river has risen

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2082 | A storm forecast says a rise before the river has risen | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-storm on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
- [x] 2026-12-28 — "Say it plainly" on the card "Approve words for when the flood forecast can't say rise or fall?": the words are
  "The app cannot tell from the forecast if the river will rise or fall now."
- [x] 2026-12-28 — yes to the last-day fault (a run with no day after today is compared with itself), passed on by the coordinating chat.

## What was wrong
- On the morning of a storm the app can say “A big fall expected” before the river rises. COFFEE, one of the Province’s two flood forecasts,
  gives one number a day: that day’s highest water. The app treats today’s number as if the river already stood there. Example from a real
  forecast for the Oyster River: the river stands at 2.5 m³/s, the forecast says 14.5 for today and 4.6 for tomorrow. The app says “A big
  fall expected”, hours before the river rises to almost six times its water.

## Work
- Compare this forecast with the river as it stands now. Until that is built, leave out the change when today’s number is far above the reading.

## What it does now
- COFFEE's number for today is the day's highest water. Up to 2.17 times the reading (`PEAK_GAP` in `pipeline/gauges/feed/policy.py`, the
  wider of the two medians the policy names) nothing changes.
- Past that gap no fall is told until today's readings have come near that number (within the same gap). COFFEE then says no change;
  CLEVER speaks alone where the gauge has it.
- 2.17 is a median, so the gap alone is no rise. A rise today is told only where the run's own number for yesterday was inside the gap and
  today's is past it. The river then stands 2.17 times over its reading on COFFEE's scale, and the rest of today's number is the rise.
  The Oyster at 2.5, with 4 for yesterday and 14.5 for today: "A big rise expected". Tomorrow's 4.6 counts as 2.1, not 0.8.
- The coming days keep their colours, except where such a rise is told: there they go up with the river's place on COFFEE's scale.
- A run issued today has no yesterday. On that day a storm is told as neither a rise nor a fall (days after today that go
  higher still are, as before). COFFEE issues every working day, so this is the usual case after about 9 in the morning.

- A run with no day after today is not compared with itself any more. It tells no change, unless its today still tells a rise (above).
- Where a forecast runs and no change can be told, the feed marks the gauge (`changeUnknown`, in the index and in the station file) and the
  app says "The app cannot tell from the forecast if the river will rise or fall now."
  It said "There is no forecast for this gauge now" or "The River Forecast Centre makes forecasts only in some months".
  Said on: the water's Change with no estimate, the gauge's row, and the chart's Change block. Its map label is "no estimate", as in the key.
  The line "3 with no forecast now" is left out beside such a gauge, for it would be false. The old words stay where no forecast runs.
- A marked gauge with no past years says so on the days ahead ("a forecast, but no past years to compare with"), not "no forecast".
- An old app ignores the mark and says the old words. A new app on an old feed does too. The website's gauge pages never had these words.

### Counted on the live staging feed (2026-12-29 04:05Z, COFFEE's run of Dec 24, its last day Dec 28)
- 148 gauges have a COFFEE run, 142 a reading and a number for today. Past the gap (in brackets: not risen by a quarter in 24 hours):

  | today's number over the reading | median | past 2.17 | past 4.34 | past 10 |
  |---|---|---|---|---|
  | COFFEE alone (24) | 2.75 | 13 (9) | 8 (5) | 0 |
  | with CLEVER (118) | 1.47 | 36 (27) | 19 (16) | 3 (3) |

- The words of this snapshot against the old code: 26 of 148 differ, all "Little change expected" before, from a run compared with itself.
  24 now say that the app cannot tell (23 with COFFEE alone, and 08FF003). 08DB013 (1.1 for 0.369) and 08HC006 (10 for 2.33) say "Rising".
  The first version of this fix changed 18, 7 of them to "A big rise expected" at gauges with COFFEE alone.
- The same run asked again on Dec 24 to 28, COFFEE alone, one morning a day, 705 answers. "Wrong" is against the water that came after:

  | | old code | first version | now |
  |---|---|---|---|
  | falls told, wrong (the river rose by a quarter or more) | 56 | 4 | 4 |
  | falls told, not wrong | 67 | 22 | 22 |
  | rises told, wrong (it did not) | 100 | 182 | 107 |
  | rises told, right | 90 | 153 | 94 |

- What this can't prove: it is one run, one storm and one holiday weekend. A run this old is rare, CLEVER's older runs are not in the
  files, and for Dec 24 to 26 only daily means are (yesterday's stood in for the morning's reading).

### Limits
- With no reading, or one that is too old, COFFEE is still compared with its own number for today, as before.
- Today's number may be up to 2.17 times the reading with the high water still ahead: that can't be told from a normal day, and a fall is told.
- Beside CLEVER, a fall that CLEVER tells is still told.

## Acceptance
- `app/workers/feeds/test/gauges.peak-ahead.test.ts` (calm, before, during, after, a run issued today, with CLEVER, the whole run):
  9 of the first 15 fail on the old code, 7 on the first version of this fix; the last-day tests failed before it was mended. All pass now.
- The new words: `conditions`, `change`, `gaugeSide`, `routeMap`, `horizon`, `one-donor-state`, `DonorPanel`; the mark over a whole run,
  a run that reuses its forecasts and a gauge that stops answering: `gauges.quantities`.
- `gauges.saved`: one old answer is edited (08DB013 on Oct 23, "Falling", is now no change told). `gauges.golden` is as it was.
- Not checked: the live feed during a storm; the new words on a real phone.
- Not met on the day a run is issued (nothing is told then): Until today’s high water has come, the app says that a rise is expected today.

Size: S.
