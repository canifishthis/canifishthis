# Batch 5b state (b012/5b-feeds)

- Updated: 2026-12-07 19:41 Pacific
- Taken by: the 5b chat (since 2026-12-07 18:02 Pacific)
- Done: T1130 f6a1a10aa (200 + 204 count as started; a test per status). T1353 5d9ea97 (undatable check skips a row the
  published matches.json gives a curated from/to; email key follows). T1136 503b8e593 (three budgets RAISED with written
  reasons, shown to the owner: web conditions_open 1.15 -> 1.25 MB, web first_tap 4.4 -> 4.8 MB, water 2.85 -> 3.05 MB;
  nothing grew since 0.9.0).
- In hand: staging run done (T1353 ticket: 5 of 6 drop out; Alexander Creek is a curated id gap, written there). Next:
  merge origin/main (T1093 not on main at 2026-12-07 19:41 Pacific), one independent review, delete this file, before_pr --enqueue.
- Other batches' files touched (small): T1136 edits pipeline/deliver/release/{build,contract}.py (batch 5a's folder),
  app/packages/data/src/pack.generated.ts and pipeline/tests/test_t796_book_closures.py: three gate numbers + reasons.
- Traps: batch 1's T1093 adds one line to app/workers/feeds: merge origin/main before the PR. water-facts is now the
  tightest file (3.4 %), no ticket owns it.
