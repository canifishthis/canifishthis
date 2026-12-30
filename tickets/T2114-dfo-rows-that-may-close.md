# T2114 — A DFO row the app can't read never leaves a salmon "Open"

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2114 | A DFO row the app can't read never leaves a salmon "Open" | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: both apps

Source: bug hunt h2-1 and h2-3, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page: "On such a row's days, show “Check DFO” for its fish in place of “Open”." It narrows D6.

## What was wrong
- DFO adds a row in words it never used ("Closed to salmon fishing") under a river whose known row opens coho. The app quoted the new words
  in a box, but the answer, the map and the number stayed "Open".
- A new row that the reader refuses ("No fishing for all species") kept the river's last answers: still "Open".
- No saved DFO page has such a row. In 62 pages every closure is read as closed.

## What it does now
- Words the registry does not hold: "check DFO" for the row's fish on its days, where the known answer was open or catch and release. A known
  closure stays. The feeds worker and the pipeline answer alike.
- A refused row whose words say that something is closed: the place keeps its last answers but for that row's days and fish, which read "check
  DFO". The box shows its words. Dates that do not read are every day; a fish that does not read is every salmon.
- Also where the reader takes gear from such a row ("Closed to salmon fishing. Bait ban"), or stops at a number ("…, 0 retention").
- As before: "To be determined", new words that only speak of gear on a gear row, and a refused row that closes nothing (D6).

## Acceptance
- [x] `dfo.t2114.test.ts` on the real Region 2 page; two shared rows in `dfo-rows.json`, read by both languages.
- [x] No answer of the saved pages changed (`python-vectors.generated.json` only gained the new rows).
- Not done: a catch and release row of a fish inside that same fish's daily limit (h2-2) still shows the limit. L30 does not decide it.
- Not done: new words beside a limit in one cell ("1 per day. Closed to salmon fishing above the bridge") keep T321's answer: open, no number,
  DFO's words in the box.
