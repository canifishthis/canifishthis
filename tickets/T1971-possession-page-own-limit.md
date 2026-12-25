# T1971 — The Possession page counts with this water's own limit, and says the rule on two regions

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1971 | The Possession page counts with this water's own limit, and says the rule on two regions | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-r76-hand-2` and `q-words-120` (bug hunt round 76).

## The bug
Spider Lake has a limit of 4 trout and char a day. Its Possession page said "With a daily quota of 5 trout you may have 10", one fixed
example of the glossary, used where no row of the page stored an example of its own.

## Built
- `troutPossession` in core `regs/sheets.ts` makes the example from the page's own trout row: the total its limit belongs to, times the
  possession rule's number of days. "With 4 trout and char a day you may have 8: 2 days’ fish."
- Where the region gives fewer from streams, possession still counts the total (RULINGS, ROUND20h 3), so the page adds the sentence the
  pipeline already has for it: "Possession doubles the 4 a day, not the 2 from streams."
- No trout example where none may be kept, where no one total stands behind the number, where one of the fish has another possession
  limit (Region 7: 1 day of lake trout and bull trout; found by the second review) or a daily limit above the total (Kootenay Lake). The
  fixed example is no longer used here.
- It comes first; the other fish (whitefish, bass) keep their stored examples after it.
- One new line on every Possession page: "Fished in two regions? You can’t have a full quota from each." (the book, page 9: "Quotas are
  not cumulative: you cannot possess a quota from each region that you fish.")
- No data build is needed. `tools/possession-example.release.test.ts` reads the page of every part of the mini release.

## Owner
- [x] 2026-12-25 — isbug-r76-hand-2: yes, it is a bug (the card: "New words: “With 4 trout and char a day you may have 8”. Other rows
  already say it like this. Where all trout go back, there is no example.").
- [x] 2026-12-25 — q-words-120: a, "Yes, add this line": “Fished in two regions? You can’t have a full quota from each.”
