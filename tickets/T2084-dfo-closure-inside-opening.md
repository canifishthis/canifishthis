# T2084 — A DFO closure inside a salmon's open season closes its days

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2084 | A DFO closure inside a salmon's open season closes its days | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps, data

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-dfo-inside on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- A DFO closure inside a salmon’s open season would be ignored. If DFO lists coho as open from September 1 to December 31, and adds a second
  coho row that closes it from October 10 to 20, the app shows coho open on all those days.

## Work
- When one salmon has an opening and a closure on the same day, the row whose dates lie inside the other decides. Where neither does, the
  app says to check DFO.

## What it does now
- On one place, when one fish has an opening and a closure in force on the same day, the row dated inside the other speaks (RULINGS L30).
  Coho closes October 10 to 20 inside a September to December season; "October 10 until further notice" closes from that day to its end.
- Where neither row lies inside the other, the fish reads "check DFO", in the words of both rows. No word on screen is new.
- Catch and release counts as an opening. Two "All" rows are read the same way. "All" against one named fish stays as it was (L24).
- An opening inside a longer closure stays open, as before (Region 6's sockeye, August 1 to 14).
- On the same dates, "No fishing" beside a limit reads "check DFO". "Non-retention" beside a limit leaves the limit, as before (T349).

## What the recorded pages say
75 saved pages, 2017 to 2026: a fish has both kinds in force on one place in one case only, Region 6's sockeye. Its answer is the same, and
no saved page's answer in the shared vectors changed.

## Not in this ticket
- A closure "until further notice" ends with the calendar year where a dated opening holds in January (ruling D5): coho open September 15 to
  January 31 and closed "October 10 until further notice" reads closed to December 31, then open in January. It was so before.
- A closure of only some of the fish ("No retention of wild coho") closes coho on its days, as it does when it stands alone.

## Acceptance
Tests: six cases marked T2084 in the shared rows `dfo-rows.json`, read by `test_t671_salmon_rows.py` and the worker's `dfo.t671.test.ts`;
four failed on the old code in both languages, two pin what must stay.
- [x] A test that fails today and pins this: Coho shows closed on the days that the closure covers.

Size: S.
