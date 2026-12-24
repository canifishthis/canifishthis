# T1879 — The Bella Coola's top line says its licence is not needed now

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1879 | The Bella Coola's top line says its licence is not needed now | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 37, `r37-eyes-1` (2026-12-24), live.

## The bug
From March 1 to May 31 the line under the name said "Class II water · Classified Waters Licence · Mar 1–May 31". The Licence
tab said that you need only the basic licence. The Licence tab is right. The book, p.43: "Class II water downstream of
Young Creek, Mar 1-May 31. NOTE: Classified Waters Licence or Steelhead Stamp not required until reopened to steelhead
fishing". A person could pay $17.15 for nothing, or $22.86 a day. The Bella Coola, the Atnarko, Burnt Bridge Creek and their
creeks have it: 35 named waters or parts.

## Built
- `classBadge.ts` reads the closure that the book's note names (`suspended_while`, already in the app's data). While it
  stands, the line is "Class II water · Mar 1–May 31 · no Classified Waters Licence needed until steelhead fishing reopens".
- The Licence tab says the same line once, above the list of what you need. Not for a child under 16.
- The dates stand beside the class, not at the end: at the end they read as the day when steelhead fishing opens again.
- When steelhead fishing reopens, the data puts the licence in force and the old line comes back by itself.
- No data build is needed.

## Owner
- [x] 2026-12-24 — r37-eyes-1: yes. Note: "Should still add date too". The words on his card: “Class II water · no Classified
  Waters Licence needed until steelhead fishing reopens”. The Licence tab says it too.
