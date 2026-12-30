# T2153 — A gauge keeps its last water temperature when Water Office sends none

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2153 | A gauge keeps its last water temperature when Water Office sends none | IN PROGRESS — built, in its pull request | — | the merge, then the feeds worker's deploy: staging, later production |

Release: this release
Affects: data

Source: the Mac's test of river temperatures (T2151), 2026-12-30: staging's index of 00:35 UTC had no water temperature for any of its 422 gauges, the
one of 01:05 had 297 again. Under Conditions, Temp every river was grey, with no word why.

## Owner
- [x] 2026-12-30 — asked "May I fix it by keeping each station's last reading from that day?": "Fix 3."

## Cause
At 00:35 UTC Water Office's site answered HTTP 522 to the requests for temperatures (`/status`, `eccc-temperature`). `fetchTemperatures` leaves out
a request that failed, and the index was published without them.

## What it does
- A gauge with no temperature in this run's answer keeps its last one (`temp_last.json`, stored since T2128), with the time it was measured, for as long
  as any reading counts as today's: 6 hours (`READING_MAX_AGE_HOURS`). After that it goes, as before.
- It is no second measurement: the history that a temperature is compared with takes only what a run read.
- The ice rule (T1845) sees it like any temperature: a river in ice stays marked when Water Office is silent.
- `/status` counts `temperatures` and `temperaturesKept`. A run that got none at all, where some of its gauges sent one in the last days, is
  degraded and says so.
- The first run of a new store fills in from the history, which has no dates. Such a value is never shown as a reading.

## Acceptance
- [x] Tests in `test/gauges.robust.test.ts` and `test/gauges.age.test.ts`.
- [ ] Staging after the deploy: `/status` shows `temperatures` near 297.
