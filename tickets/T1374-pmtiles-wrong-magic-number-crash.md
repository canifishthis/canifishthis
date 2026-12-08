# T1374 — "Wrong magic number for PMTiles archive": the crash kind is still climbing and now on 0.11.0

Status: DONE — 9a4627458, 34b5d34ab, a8c35feeb (#643); the owner deployed the feeds worker to production (A7) 2026-12-08; read back the same day: production /crashes counts 13 crashes as crawler and none of the three hashes is a defect

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1374 | "Wrong magic number for PMTiles archive" crash kind, still climbing, now on 0.11.0 | DONE | 9a4627458, 34b5d34ab, a8c35feeb | — |

Source: production crash kind c920e3c59673b7ec ("Wrong magic number for PMTiles archive", x128 on 2026-12-03, versions
0.8.1, 0.8.3, 0.8.4 and 0.11.0; it was x47 on 2026-11-22) and its sibling be0617731470214c ("Unable to parse the tile …
Unimplemented type: 3", x5). T1005 triaged both on 2026-11-22 as one search-engine renderer that answers a byte-range
request with bytes cached for another range of the same URL (every archive on R2 answers `Range: bytes=0-16383` with 206
and the `PM` magic), to be classed `crawler`. Read by `pipeline reports` in the T1373 close-out.

## Work
1. Read the kind on the production worker (`GET /crashes`, both hashes): platform tag (`web (crawler)` since 127296a64?),
   user agents, pages, and whether any 0.11.0 hit comes from a real browser or the phone apps.
2. Crawler only: make sure the worker classes it `crawler` (T1365's classes) so it leaves the defect list; record it.
3. A real reader: reproduce (the archive URL, the range, a cache in between), then fix where the bytes go wrong (a
   cache-busting range key, a retry on a bad header, or the Worker's range answer); never swallow the error (W46).

## Acceptance
The two hashes are either classed `crawler` with the evidence written here, or fixed and gone from the defect list for
7 days after the fix ships.

Depends: T1005 (the triage), T1365 (worker classes). Size: S. Owner: no.

## Read 2026-12-06 (`GET /crashes?class=all`, production)
| kind | reports | installs | crawler-tagged | versions |
|---|---|---|---|---|
| c920e3c59673b7ec "Wrong magic number" | 142 (11-19 → 12-06) | 1: a916f6f81cd61f75 | 49 | 0.8.1 11, 0.8.3 27, 0.8.4 7, 0.8.5 48, 0.9.0 20, 0.11.0 29 |
| be0617731470214c "Unimplemented type: 3" | 5 (11-19 → 12-03) | 1: a916f6f81cd61f75 | 1 | one each 0.8.1 → 0.11.0 |

- Every report came from ONE install, a916 (the kind's `installs` holds every distinct sender, up to 100): T1005's
  search-engine renderer (pinned clock: the sample is stamped 00:00:02 UTC and received 10:21; seeded Math.random).
- The 49 tagged reports are exactly the 0.9.0 (20) and 0.11.0 (29) ones: every report from a build that names crawlers
  (127296a64 is in 0.9.0, not 0.8.5) says `web (crawler)`. The 93 untagged ones are 0.8.x builds that could not say.
- No reader: no second install, no phone (`web` only). The User-Agent is never stored, so the install is the evidence.
- Why it stayed a defect: `classifyKind` asked for crawler ≥ count, which old untagged reports can never meet.

## Classed (9a4627458, tightened after review; `app/workers/feeds/src/crashes.ts` `oneCrawlerInstall`)
A kind is `crawler` when all its reports came from ONE install and every report from a build that can name a crawler
(0.9.0 on; 127296a64 is in 0.9.0, not 0.8.5) was tagged: `crawler` ≥ the reports from 0.9.0 on. Untagged reports may
only come from builds that cannot say. By who sent it, never by its text. It stays a defect if a second install sent it,
if one untagged report came from 0.9.0 on (a tester's browser profile that also ran Lighthouse or a webdriver is a
reader), or if `installs` may miss a sender (a version ≤ 0.4.0 sent crash/1 with no install id; a sender with no app
version; a version list at its cap of 20). Still stored, counted (`counts.crawler`) and listed (`?class=crawler`).
- On the 12-06 data it reclasses exactly three kinds, all a916, all named crawler by T1005: c920e3c59673b7ec (49 tagged
  of 49 from 0.9.0 on), be0617731470214c (1 of 1), 240b0d41d6fc2c88 (AsyncRequireError: 2 of 2 from 0.11.0; its one
  untagged report is 0.8.1, so it still classes). Staging: none.
- A kind that leaves `crawler` (a reader or an untagged report meets it) stores `reopened` (the time) and is told again
  in the digest under its own key `crash:<hash>:reopened:<time>`, once; it is read on the day's repeat pass, so within a
  day. Tests `crashes.test.ts` "(T1374)" ×3 (the mixed install, the version guards, the reopen); each guard or step
  removed in turn fails one (8 mutations).

## Owner

- [x] 2026-12-06 — Once this ticket's pull request has merged: deploy the feeds worker to production (A7). Then
  `GET /crashes` lists c920e3c59673b7ec, be0617731470214c and 240b0d41d6fc2c88 under `crawler`, not as defects.
  → 2026-12-08 "okay i did worker to prod"; Claude read `pipeline reports --only worker-prod`: crawler 13, defect 27, expected 8, network 8; none of the three hashes among the defects.
