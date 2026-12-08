# T1353 — The feeds worker's undatable check lists notices the owner has already dated

Status: DONE (5d9ea97+d4b9ca244) in batch 5b (b012/5b-feeds, 2026-12-07)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1353 | The feeds worker's undatable check lists notices the owner has already dated | DONE | 5d9ea97+d4b9ca244 | Alexander Creek: its curated date is on a gone id (Staging proof, below) |

Source: T1325 (2026-11-30). The worker's `undatableEvent` (`app/workers/feeds/src/inseason.ts`) reads only the page;
it never sees a curated `effective` in `data/curated/inseason/notice_waters.json`. T1325 dated its six notices (owner:
"A: keep until dropped" for each), but the email is keyed by the set of undatable rows: the day any other notice turns
undatable, the next email lists these six again, and T1325's acceptance ("the worker's next run sends no undatable
report") cannot hold.
What it means for the angler: nothing; the banners already follow the curated dates in the app. Owner noise only.

## Work
1. The worker already reads the published links `feeds/inseason/matches.json` (`inseason.ts` ~264, `matchedWaters`
   ~457), which carry each notice's curated `from` / `to`; never a copy of the curated file (AGENTS 40, 56).
   `undatableEvent` runs (~190) before the links are read: move it after, or pass the links in.
2. `undatableEvent` leaves out a row whose id the links give a curated `from` or `to`.
3. A worker test: an undatable row with a curated `effective` is not listed; one without still is.

## Acceptance
The worker test above; a staging run lists none of T1325's six.

Depends: T1325 (the six dates in a data release). Size: S. Owner: no. Default: n/a.

## Staging proof (b012/5b, 2026-12-07)
Deployed to staging (`deploy/staging/feeds.sh`, version 561d6875); all three jobs ok. On the live page (32 rows) with
staging's `feeds/inseason/matches.json` (7 curated-dated ids), the undatable list goes from 6 rows (Heber Creek, Fraser
River x3, Alexander Creek, Lardeau River) to 1: **Alexander Creek** (downstream of the easternmost Hwy 3 bridge).
That one is a data gap, not the worker: T1325 (6d857c833) dated id `is-f9e5db230277`, which no live row carries now; the
live notice is `is-00172e79bde1` (effective "August 27, 2025", "No Fishing September 1 to October 31 ..."), with no
curated date. Fix: move the curated `effective {"from": "2025-08-27"}` to `is-00172e79bde1` in
`data/curated/inseason/notice_waters.json` (a data release carries it); left for its own ticket, outside batch 5b's
folders. Until then the worker lists that one row once.
