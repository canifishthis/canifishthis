# T1882 — A river's rule on its side creek names the river

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1882 | A river's rule on its side creek names the river | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 42, `r42-along-1` (2026-12-24), live.

## The bug
The Babine River's row holds for the creeks that flow into it. On such a creek the Methods tab said "No angling (from a boat) —
downstream of adult counting fence". The creek has no fence, and no river was named. 130 named creeks have a line like this.

## Built
- `sideCreek.ts` `sideCreekLabel`: "No angling (from a boat): Babine River’s side creeks, downstream of adult counting fence". It is used in the line
  at the top, under Methods, "Boats", and in the note "Closed to some anglers".
- Not changed: a rule that names no place ("No powered boats"), a rule on the river itself, and the rule's own sheet, which
  already says the river.
- Also not changed: 12 creeks of the Atnarko River. Their boat rule stands in the book's row "Atnarko/Bella Coola Rivers", and the
  row's name does not say which of the two rivers it is about. Found by the second review. T2018 reads the river from the rule's own words.
- (2026-12-25, `r88-stop-1`) The note "At certain times" says the same words: on McNeil Creek it named the Zymoetz on Friday and not on Wednesday. The
  release's own test of this (`t800.release.test.ts`) failed on main; a small invented case now holds it in GitHub too. The same run asked
  `t670.release.test.ts` for the 65-and-over fee line that T1674 added.
- No data build is needed.

## Owner
- [x] 2026-12-24 — r42-along-1: yes. The words on his card: "No angling (from a boat): Babine River's side creeks, downstream of adult counting
  fence".
