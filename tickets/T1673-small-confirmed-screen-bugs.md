# T1673 — Small screen and word bugs Dawson confirmed

Status: IN PROGRESS — built; waits for its review and the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1673 | Small screen and word bugs Dawson confirmed | IN PROGRESS | — | review and merge with T1671 |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes to each ref below. No new words: each fix uses words the app has.

| ref | what was wrong | now |
|---|---|---|
| r6-sheets-3 | "See every regulation line" for protected species was empty | lists the rule that closes them |
| r3-diff-a-2 | "How this was decided" printed the same steps once per fish | one list for fish the same steps decided; unused lines once |
| r2-fuzz-6 | an in-season change of one day read "Oct 15–Oct 15" | "Oct 15" |
| hooks-6 | the Runs map left open for days stayed on the old day | follows today until the reader moves it |
| screens-b-7 | a screen reader did not hear DFO's mark on the Salmon row | the mark's title is in the row's name |
| screens-b-6 | on a salmon-only day Licence was drawn with no tab | it has its tab |
| r5-browsers-3 | a browser with no new window fetched 25 MB, then nothing | nothing fetched; the card offers Retry and B.C.'s PDF |
| r6-sheets-5 | Back from a glossary term went to the top of the list | goes back to the place in the list |
| r2-site-4 | website: "1 waters" | "1 water" |

## Owner
- [x] 2026-12-22 — Are these nine bugs? → yes to each on the findings page (2026-12-22)
