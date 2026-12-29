# T2107 — An "All" closure no longer hides a salmon's own closure

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2107 | An "All" closure no longer hides a salmon's own closure | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps, data

Source: the checks of 1.1.0-rc.2 on the real phones, 2026-12-28 (found beside T2084).

## Owner
- [x] 2026-12-28 — the card "Fix the six new small bugs for 1.1.0": "Yes, all six".

## What was wrong
- DFO rows on one place: "All, Jul 1 to Sep 30, No fishing", "Coho, Aug 1 to 31, 2 per day", "Coho, Aug 15 to Oct 31, No fishing".
  On August 20 coho read "open". Without the "All" row it read "check DFO", as ruling L30 says.
- L24 ("All" against one named fish) runs first. It dropped coho's own closure, because that closure runs on past the "All" row.

## What it does now
- An "All" closure never takes a fish's own closure away from beside its opening. The two are then weighed as L30 says.
- August 20 reads "check DFO", in the words of both coho rows. The same with catch and release in place of "2 per day".
- Unchanged: an opening inside both closures is open; an opening dated past the "All" row is closed on the "All" row's days.
- No word on screen is new.

## Acceptance
Tests: two cases marked T2107 in the shared rows `dfo-rows.json`, read by `test_t671_salmon_rows.py` and the worker's `dfo.t671.test.ts`.
The first failed on the old code in both languages; the second pins what must stay.
- [x] The rows above never read "open" from August 15 to 31.
- [x] The saved DFO pages give the same answers as before.
- [ ] On the Mac, before the merge: the data release's salmon answers do not differ.

Size: S.
