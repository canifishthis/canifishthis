# T2111 — Last year's river days stay in the gauge feed after New Year

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2111 | Last year's river days stay in the gauge feed after New Year | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging and production |

Release: this release
Affects: both apps

Source: bug hunt h8-3, 2026-12-29.

## Owner
- [x] 2026-12-29 — decision card "Fix these two new bugs for rc 3 as well?": "Yes, both".

## What was wrong
- At a gauge's first reading of January 1 the feeds worker threw away January to November of the year before, and December on February 1.
- HYDAT, the government's archive, brings that year only months later. Until then the Year chart has no line for it, and a visit logged
  late gets no flow for its day.

## Work
- Keep last year's days in the gauge's file until the archive has them.

## What it does now
- A gauge's file has a new list, `lastYear`: the days of last year that `daily` no longer holds. `daily` itself is as before.
- A day goes from the list when the archive (`recentYears`) reaches it: flow and level apart, and a year that comes in parts goes in
  parts. The whole list goes a year later at the latest.
- A level from before the gauge's zero moved is left out (T1827's open list, and the archive's own cut); its flow stays.
- Nothing more is asked of ECCC: a gap of last year is never looked for.
- Why a list of its own: apps from 1.0.0 on call any flow from last year's line "HYDAT daily mean" on a visit. Of these days that is
  false: they are ECCC's provisional means. App 1.0.0 does not read the new list, so it says nothing false, and draws no line for 2026.
- App 1.1.0 reads the list: the Year chart draws 2026, and a visit's flow from it is "ECCC's daily mean, provisional" (words the app has).
  This also ends the same false word for a December day read in January.

## What must be deployed, and when
- The feeds worker, staging and then production, BEFORE the evening of December 31, 2026 (B.C. time). After that the days are gone.
- Staging: `deploy/staging/feeds.sh`.
- Production, THE OWNER ONLY: `deploy/prod/feeds.sh --dry-run`, then `CONFIRM_PROD=bc-fishing-feeds deploy/prod/feeds.sh`.
- After New Year never put back a feeds worker from before this change: its first run drops the list.

## Acceptance
- `app/workers/feeds/test/gauges.last-year.test.ts`: the real run over December 31, January 1, February 1, March 1, December 31, 2027 and
  January 1, 2028; a silent gauge; flow in the archive and level not; a part of a year; a leap year; a moved zero; no request more.
- `app/packages/data/src/sql/lastYear.test.ts`: the join in the feed reader, last year's line, and the source said of a visit's day.
- The saved run and the Python parity cases are unchanged.
- Size, on the 421 real files of staging: at most 11.5 kB more for a gauge (about 4 kB sent), 4.3 MB for all, reached at the end of 2027 if
  the archive has brought nothing. In January a file is no bigger than now.
- Not checked: the line in the real app; a live worker's memory and time with the longer files; a deployed run over New Year.

## Not in this ticket
- `pipeline/gauges/feed/climatology.py` keeps "this year - 1" and "this year - 2": the first archive build of 2027 drops 2024, and gauges
  whose newest year is 2024 (63 flow, 68 level) have no earlier year at all. A later ticket.
- A moved zero that nobody has listed cannot be seen here. One accepted in `datum_change_stations.json` without having been open in a
  published `clim.json` first leaves last year's old levels in the list (`datum.py` guards this year's line only).

Size: S.
