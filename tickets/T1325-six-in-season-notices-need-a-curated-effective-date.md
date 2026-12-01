# T1325 — Six in-season notices need a curated effective date
Status: IN PROGRESS — 6d857c833 (#510); left (Claude): the 0.11.0 data release (T1351) ships the six dates

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1325 | Six in-season notices need a curated effective date | IN PROGRESS | 6d857c833 (#510) | left (Claude): the release (T1351) ships the six dates; the worker's list is T1353 |

Source: the production feeds worker's email to the owner, 2026-11-29, minutes after its 0.10.0 deploy: "6 in-season notices print ranges the app cannot date (shown until the page drops them) ... Give each a curated `effective` in data/curated/inseason/notice_waters.json." The check is new in that worker (T1167, 2026-11-26) and is sent once per set, so this is its first report, not a fault of the release.
What it means for the angler: an in-season notice is a banner on its water and never changes an answer. These six stay shown until the Province's page drops them, where a dated notice would end on its day; none is hidden and none is ended by a guess.
The six (the email's text is the source, kept in the planning notes of 2026-11-29): Region 1 Heber Creek (effective August 27, 2026); Region 2 Fraser River, steelhead downstream of Spuzzum Creek (September 16, 2025); Region 3 Fraser River, steelhead Hells Gate to Spuzzum Creek, and upstream of Hells Gate (Sept 16, 2025); Region 4 Alexander Creek (August 27, 2025); Region 4 Lardeau River (April 4, 2025); Region 5 Fraser River, steelhead from the Chilcotin River to the Region 5 boundary (Sept 16, 2025).
Work: 1. to the owner, one notice per question, leading with what the banner shows now and what it will show: the `effective` from / to he rules (the file already holds one, his Fraser River entry of 2026-11-10). 2. written through the review app's In-season tab or by hand, validated by `pipeline.regs.inseason.matches`; never guessed by an agent. 3. Heber Creek's printed year (2026) and the two-range texts are checked against the Province's page first.
Acceptance: the worker's next run sends no undatable report; each of the six has the owner's dates with his note.
Depends: none. Size: S. Owner: dates each notice. Default: n/a.

Release: owner 2026-11-30 put this in 0.11.0 with T1340 and T1350 ("Safety + polish").

## Findings (2026-11-30)
- The page (read 2026-11-30, "Last updated on August 26, 2026") prints all six as the email quoted; every one is
  already matched to its water in `notice_waters.json`, so only the dates are open. The Region 4 Alexander Creek row is
  the downstream one (`is-f9e5db230277`); the upstream row is a clarification the check skips. Heber Creek's 2026 is
  what the page prints (beside its own "No fishing" row of April 1, 2026).
- Each prints a yearly range ("August 15 to December 31") under an effective day that does not open it, so the app
  cannot date it and shows it from that day until the page drops it. A dated `to` would hide it after that day even
  while the page still lists it; for a 2025 notice that is already past.
- The worker's undatable check (`app/workers/feeds/src/inseason.ts` `undatableEvent`) reads only the page, never
  `notice_waters.json`: a curated `effective` does not take a row off its list. It is sent once per set, so it stays
  quiet until the set changes, then lists these six again. Meeting the acceptance needs the worker to skip a row the
  release dates: T1353.

## Owner

- [x] 2026-11-30 — Region 1 Heber Creek (`is-74fcb31b2d0b`, effective Aug 27, 2026: no fishing upstream of the lower
  canyon Nov 1 to Aug 31, no fishing below it, fly only between). Now: shown from 2026-08-27 until the page drops it.
  A: keep that, recorded as checked (`from` 2026-08-27, no end); B: end it 2027-08-31 (the upstream range), which
  also ends the undated closure below the canyon. Default: A. → "A: keep until dropped (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Region 2 Fraser River, steelhead below Spuzzum Creek (`is-8cd37f6e5bf9`, effective Sept 16, 2025:
  Aug 15 to Dec 31). Now: shown from 2025-09-16 until the page drops it. A: keep that (`from` 2025-09-16, no end);
  B: end it 2025-12-31 (gone from the app today). Default: A. → "A: keep until dropped (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Region 3 Fraser River, steelhead Hells Gate to Spuzzum Aug 15 to Dec 31 and above Hells Gate all
  year (`is-14c1a6f972a3`, effective Sept 16, 2025). Now: shown from 2025-09-16 until the page drops it. A: keep that;
  B: end it 2025-12-31. Default: A. → "A: keep until dropped (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Region 4 Alexander Creek below the easternmost Hwy 3 bridge (`is-f9e5db230277`, effective
  Aug 27, 2025: no fishing Sept 1 to Oct 31, quota 1 and bait ban June 15 to Aug 31, bull trout release, Class II).
  Now: shown from 2025-08-27 until the page drops it. A: keep that; B: end it 2025-10-31. Default: A. → "A: keep until dropped (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Region 4 Lardeau River (`is-a9ddfd332aa7`, effective April 4, 2025: no fishing between the Trout
  Lake outlet signs and the signs near Mobbs Creek; exempt from the spring closure and the winter release; RB 5, BT 2
  any size). Now: shown from 2025-04-04 until the page drops it. A: keep that; B: end it 2025-06-14. Default: A. → "A: keep until dropped (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Region 5 Fraser River, steelhead Chilcotin River to the Region 5 boundary (`is-498820589328`,
  effective Sept 16, 2025: Jan 1 to Dec 31). Now: shown from 2025-09-16 until the page drops it. A: keep that; B: end
  it 2025-12-31. Default: A. → "A: keep until dropped (Recommended)" (2026-11-30)
