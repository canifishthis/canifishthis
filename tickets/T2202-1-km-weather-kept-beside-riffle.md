# T2202 — Canada's 1 km weather forecast is kept beside RIFFLE, for a later test

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2202 | Canada's 1 km weather forecast is kept beside RIFFLE, for a later test | IN PROGRESS | | The merge, and a look at the first morning's run |

Release: this release
Affects: data

## Owner
- [x] 2027-01-02 — on a card, "Save Canada's 1 km forecast from now on, to compare it later?": "Yes, start now"; and "start now and why not just use 1km then?"

## Why
RIFFLE reads Canada's 2.5 km rain forecast. The 1 km one for the west (experimental, 00 and 12 UTC, 48 hours) might tell rain in steep valleys better, but no past runs were found
in the open, so it can't be scored. Each run is replaced a day later: what is not kept now is gone.

## What it does
- The day's run of `feeds-riffle.yml` on the weather of 06 UTC ends with two new steps (`pipeline/gauges/riffle/west.py`): rain per river by the 1 km and the 2.5 km forecast of the same hours, for the
  last two 1 km runs (written first), and RIFFLE's forecast of the day told again with each. One private file of 0.13 MB a day, `private/feeds/riffle/west/<day>.json`.
- So the two can be compared storm by storm, against the gauges and the rain that fell, with everything else the same.
- Nothing reads the file. RIFFLE's own forecast is the same to the last digit: it is only made by a function that can be called twice (`run.tell`).
- The steps come last. Where both 1 km runs are missing or something breaks, the run is red, with RIFFLE and the clarity already kept.

## Limits
- The 1 km run of 00 UTC is 6 hours older than the 2.5 km one that RIFFLE reads live, so the fair comparison is the one with the 2.5 km run of 00 UTC, in the same file.
- RIFFLE's correction of rain to the record was learned on the 2.5 km forecast and is used for both.
- It reaches 416 of 439 gauges. A clear answer takes about two autumns and winters.

## Tested
- `test_riffle.py` "(T2202)". Live on 2027-01-02 with the two newest 1 km runs: 14 s, and the day's forecast told as by the code before, number for number.
- Independent review done: it found that no run started by the worker would have kept anything, since the worker always names the day; fixed, with a test.
- Not seen yet: a real run on GitHub.

Size: S.
