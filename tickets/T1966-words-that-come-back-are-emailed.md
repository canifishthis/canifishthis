# T1966 — Words that come back are emailed again, and a notice of two rules keeps the lasting one

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1966 | Words that come back are emailed again, and a notice of two rules keeps the lasting one | IN PROGRESS | — | the pull request |

Release: this release
Affects: data

Source: the bug hunt of 2026-12-25 (r71-notice-2, r71-notice-3).

| what was wrong | fix |
|---|---|
| the owner's email about DFO's words, or the Province's words beside its tables, was sent once a year for the same words: a closure taken away and put back was not told | the key holds the text before and when it was read, as T1690 did for the main email |
| "No fishing upstream, November 1 to August 31. No fishing downstream." left the page whole on September 1 | a range is the notice's own only when the text says "no fishing" once, no other sentence has a rule, and no "extended to" follows. Else the owner is asked for the dates, as for two ranges |

## Owner

- [x] 2026-12-25 — Are these bugs, with the fixes "The email also looks at what stood there before, as we did for the main email." and "The
  app takes the dates for the whole notice only when it has one rule. For two rules, it asks you by email"? Yes to both on the All
  findings page, with no note.

## Notes

- On the page saved on 2026-10-28 only Heber Creek's notice loses its range, and its dates are set by hand: nothing changes on a page.
- `outside.json` (private) now holds its time too; the older shape is read. Python twin and `python-vectors.generated.json`: the new key.
- Live after the feeds worker is deployed (the owner's step).

## Test on the Mac

None. The feeds worker's deploy is on the Mac list.
