# T1325 — Six in-season notices need a curated effective date
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1325 | Six in-season notices need a curated effective date | OPEN | — | the owner dates each notice (review app, In-season tab), then the next data release carries them |

Source: the production feeds worker's email to the owner, 2026-11-29, minutes after its 0.10.0 deploy: "6 in-season notices print ranges the app cannot date (shown until the page drops them) ... Give each a curated `effective` in data/curated/inseason/notice_waters.json." The check is new in that worker (T1167, 2026-11-26) and is sent once per set, so this is its first report, not a fault of the release.
What it means for the angler: an in-season notice is a banner on its water and never changes an answer. These six stay shown until the Province's page drops them, where a dated notice would end on its day; none is hidden and none is ended by a guess.
The six (the email's text is the source, kept in the planning notes of 2026-11-29): Region 1 Heber Creek (effective August 27, 2026); Region 2 Fraser River, steelhead downstream of Spuzzum Creek (September 16, 2025); Region 3 Fraser River, steelhead Hells Gate to Spuzzum Creek, and upstream of Hells Gate (Sept 16, 2025); Region 4 Alexander Creek (August 27, 2025); Region 4 Lardeau River (April 4, 2025); Region 5 Fraser River, steelhead from the Chilcotin River to the Region 5 boundary (Sept 16, 2025).
Work: 1. to the owner, one notice per question, leading with what the banner shows now and what it will show: the `effective` from / to he rules (the file already holds one, his Fraser River entry of 2026-11-10). 2. written through the review app's In-season tab or by hand, validated by `pipeline.regs.inseason.matches`; never guessed by an agent. 3. Heber Creek's printed year (2026) and the two-range texts are checked against the Province's page first.
Acceptance: the worker's next run sends no undatable report; each of the six has the owner's dates with his note.
Depends: none. Size: S. Owner: dates each notice. Default: n/a.
