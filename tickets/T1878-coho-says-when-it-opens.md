# T1878 — A salmon closed today says when it opens

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1878 | A salmon closed today says when it opens | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 41, `r41-eyes-1` (2026-12-24), live.

## The bug
On March 20 the Kitsumkalum River page said "No fishing for coho (Apr 1–Mar 31)". That is the whole year. DFO opens coho
there from September 1 to October 31, 4 a day. DFO's Region 6 page has one row for the whole area ("Coho, Apr 1 to Mar 31, No
fishing for coho") and one row for the river. On days when the river's row is not on, the area's row answers, and the app
printed its dates. "Closed today" is right. The dates are not true for this river. 32 waters of Region 6 have it.

## Built
- `salmon.ts` `opensLater`: a fish is closed today, the closed words say a whole year, and the water opens it later. Then the
  line is "Coho: closed today. Opens Sep 1 (Sep 1–Oct 31)". Another day than today is named: "closed on Mar 20".
- DFO closes several fish in one sentence on some waters (the Nass, the Kitimat). When one of them opens later, that sentence is not
  said: each fish says its own, “Sockeye: closed today. Opens Jul 1 (Jul 1–Sep 15)” and “Pink: closed today” (second review).
- The fish's own page shows the river's row first, then the area's row.
- DFO's words stay as they are for: a fish that never opens here, a closure by a fishery notice, words that do not say the
  whole year, and an opening that only a one-year notice gave (it is not promised again, as in the bar: T1678).

## Owner
- [x] 2026-12-24 — r41-eyes-1: yes. The words stood on his card: “Coho: closed today. Opens Sep 1 (Sep 1–Oct 31)”. The coho
  page shows the river’s own row too.
