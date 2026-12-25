# T1951 — On a weak signal, Conditions shows the saved readings after 3 seconds

Status: IN PROGRESS — built 2026-12-25

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1951 | On a weak signal, Conditions shows the saved readings after 3 seconds | IN PROGRESS | fix(T1951) | merge |

Release: this release
Affects: both apps

Source: bug hunt r58-trip-2. One bar of signal that carries nothing: the phone says it is online, and Conditions showed only the swimming fish for 3
minutes, with yesterday's readings in the phone. The list of gauges and then the gauge's file could each wait 45 seconds, twice.

## Owner

- [x] 2026-12-25 — isbug-r58-trip-2, on the findings page: "The saved readings come after about 3 seconds, with their time." → **"Yes, fix it"**

## What changed
- A gauge file that has not come after 3 seconds is answered with the phone's saved copy. The request goes on, and the page changes by itself when its
  answer comes. 3 seconds is the time in the card; the Rules tab waits as long for DFO's closures.
- Once one file is late, the others do not wait their own 3 seconds: the whole page comes together.
- While a file is late the saved readings follow T1950: a reading too old to be "now" says "No signal since ...".
- A visit saved on such a line keeps none of the saved readings; its gauge and its hour are asked for later, as when there is no signal.
- When the late request fails, nobody is told: an open page that heard of it would ask again at once, without end.

## Not changed
- Nothing saved in the phone: the page waits for the request, as before. There is nothing to show.
- The other feeds (DFO closures, salmon counts, water temperature) have their own limits.

## Checked
- Tests with a line that never answers, on a clock of their own. The whole data and ui tests.
- Not on a phone.

## Test on the Mac
None of its own: line 33 of `tickets/T1600-files/cloud-mac-checks.md` is the same page with no signal.
