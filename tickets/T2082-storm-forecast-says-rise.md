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

## What was wrong
- On the morning of a storm the app can say “A big fall expected” before the river rises. COFFEE, one of the Province’s two flood forecasts,
  gives one number a day: that day’s highest water. The app treats today’s number as if the river already stood there. Example from a real
  forecast for the Oyster River: the river stands at 2.5 m³/s, the forecast says 14.5 for today and 4.6 for tomorrow. The app says “A big
  fall expected”, hours before the river rises to almost six times its water.

## Work
- Compare this forecast with the river as it stands now. Until that is built, leave out the change when today’s number is far above the reading.

## What it does now
- COFFEE's number for today is a day's highest water. A gauge that reads normally sits up to about 2.17 times under it (`PEAK_GAP` in
  `pipeline/gauges/feed/policy.py`, the wider of the two medians the policy names). Up to there nothing changes.
- Past that gap today's high water is taken to be ahead. The river is put 2.17 times over its reading on COFFEE's scale, and the rest of
  today's number is a rise today. The Oyster at 2.5 with 14.5 for today: "A big rise expected". Tomorrow's 4.6 counts as 2.1, not 0.8.
- Where that rise is under two times and the days after it fall, nobody can tell if the high water has been. Then COFFEE says no change;
  CLEVER speaks alone where the gauge has it. The coming days keep their colours.
- Where today's highest reading is within the usual gap of today's number, that high water may have been: today is left out and the days
  after it are told, also as a fall.
- The index, the station file and the kept runs for the monthly score all use the same scale.

### How many gauges answer otherwise
- The recorded run (2026-10-28, 5 gauges with COFFEE, all with CLEVER too): 1 of 5, 08MH002, in its numbers (days 1 to 4), not its words.
- Every real COFFEE run in the test files, asked as if COFFEE were alone and without today's highest reading: 4 of 15 (day, reading):
  - 08CD001 (Oct 23, 23.5): "Falling" is now no change told. 61.5 forecast for today.
  - 08CE001 (Oct 23, 299): "A big fall expected" is now no change told. 693.5 for today.
  - 08MH002 (Oct 28, 9.66): "A big fall expected" is now no change told. 24.1 for today.
  - 08DB013 (Oct 23, 0.691): "Falling" is now "Rising" (1.8 times, that day). 2.7 for today.
  - The same as before: 08FB011, 08HD011, 08MH002 (Oct 23); 08CD001, 08CE001, 08FB011, 08HD011 (Oct 28); 08HD018 (Nov 28);
    08HA010, 08GF007, 08HA003 (Dec 24).

### Limits
- A gauge where COFFEE always stands more than 4.3 times over the reading would say "A big rise expected" on a calm day. None in the test files.
- With no reading, or one that is too old, COFFEE is still compared with its own number for today, as before.
- Today's number may be up to 2.17 times the reading with the high water still ahead: that can't be told from a normal day, and a fall is told.

## Acceptance
- `app/workers/feeds/test/gauges.peak-ahead.test.ts` (calm, before, during, after, with CLEVER, the whole run):
  6 tests failed on the old code, pass now.
- `gauges.golden` and `gauges.saved`: the changed answers above are edited in, nothing else moved.
- Not checked: the live feed during a storm.
- A test that fails today and pins this: Until today’s high water has come, the app says that a rise is expected today.

Size: S.
