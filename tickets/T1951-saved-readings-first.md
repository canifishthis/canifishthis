# T1951 — On a weak signal, Conditions shows the saved readings after 3 seconds

Status: IN PROGRESS — merged 2026-12-25 (365353bbb, PR 1357); left (Claude): r63-dawn-1, in its own pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1951 | On a weak signal, Conditions shows the saved readings after 3 seconds | IN PROGRESS | 365353bbb | r63-dawn-1, its pull request |

Release: this release
Affects: both apps

Source: bug hunt r58-trip-2. One bar of signal that carries nothing: the phone says it is online, and Conditions showed only the swimming fish for 3
minutes, with yesterday's readings in the phone. The list of gauges and then the gauge's file could each wait 45 seconds, twice.

## Owner

- [x] 2026-12-25 — isbug-r58-trip-2, on the findings page: "The saved readings come after about 3 seconds, with their time." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r63-dawn-1, "With a weak signal, saving a visit of yesterday takes 35 seconds", with "The app waits 2.5 seconds at most for the
  flow of that day, and fills it in later. No new words." → **"yes"**

## What changed
- A gauge file that has not come after 3 seconds is answered with the phone's saved copy. The request goes on, and the page changes by itself when its
  answer comes. 3 seconds is the time in the card; the Rules tab waits as long for DFO's closures.
- Once one file is late, the others do not wait their own 3 seconds: the whole page comes together.
- While a file is late the saved readings follow T1950: a reading too old to be "now" says "No signal since ...".
- A visit never takes such a saved reading: it would hold it for good. It reads the feed and the source by `toKeep`, which waits for the request as before.
- When the late request fails, nobody is told: an open page that heard of it would ask again at once, without end.
- (After the merge, bug hunt r63-dawn-1) A visit of an earlier day waited 121 seconds on a dead line: the day's flow was asked past the 2.5-second limit (T307). The
  limited source now answers `toKeep` itself. The old part of that wait, HYDAT's own 30 seconds, has the same limit
  now. Once one ask to our data host missed its 2.5 seconds, the later ones get 0.15 seconds each: a visit or a spot saves in about 3 seconds on a dead line. What
  was not read stays open, and the refresh asks for it again.

## Not changed
- Nothing saved in the phone: the page waits for the request, as before. There is nothing to show.
- The other feeds (DFO closures, salmon counts, water temperature) have their own limits.

- A gauge that the feed answers "not there" for (404) after its saved reading was shown: the page follows at its next beat, up to 5 minutes later.

## Checked
- A second reading by another agent found that a visit saved in the first 3 seconds, and its later refresh, kept the old reading; fixed, with tests.
- Tests with a line that never answers, on a clock of their own. The whole data and ui tests.
- Not on a phone.

## Test on the Mac
None of its own: line 33 of `tickets/T1600-files/cloud-mac-checks.md` is the same page with no signal.
