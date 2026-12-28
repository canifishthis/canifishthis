# T1992 — The bell on an iPhone says what stops a waiting download

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1992 | The bell on an iPhone says what stops a waiting download | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r79-words-1).

| what was wrong | fix |
|---|---|
| on an iPhone the bell said that new regulations download on Wi-Fi "even with the app closed"; an iPhone cancels the download when the app is swiped away, and goes on when it is opened again | the iPhone's line has the words of the first download (T722): "unless you swipe the app away from the list of open apps" |

## Owner

- [x] 2026-12-25 — r79-words-1, "The iPhone gets the words that the first download already has: “unless you swipe the app away from the list of open
  apps”. Android keeps its line." Yes.

## Test on the Mac

None before the merge.
