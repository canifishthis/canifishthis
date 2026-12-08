# T1353 — The feeds worker's undatable check lists notices the owner has already dated

Status: IN PROGRESS (b012/5b)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1353 | The feeds worker's undatable check lists notices the owner has already dated | IN PROGRESS (b012/5b) | — | build: the worker skips a row the shipped matches date; worker tests; staging deploy |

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
