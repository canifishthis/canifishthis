# T1747 — A river DFO closes to all fishing first says "Open", then "Closed"

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1747 | A river DFO closes to all fishing first says "Open", then "Closed" | IN PROGRESS | — | the pull request; the words for "could not ask DFO" (T1749) |

Release: this release
Affects: both apps

Source: bug hunt r15-lost-1, 2026-12-22. On the live website (1.0.0) too.

## What was wrong
DFO closes some river stretches to all fishing ("Finfish closure": Nitinat today, 15 named waters on Jul 15). The page took that closure
from its Salmon card. The card also waits for the gear file, which says nothing about closures, and the salmon files themselves waited
behind every other file of the page. On a slow line the page said "Open, trout 2 a day" for seconds, and kept saying it when a file was lost.

## What changed
- The closure is read from the salmon files alone (`useFinfishClosure`). A lost gear file no longer opens the page.
- Load order: the page's own salmon files, and `cw-through`, which the page waited for already, are now files of the answer (`isAnswerFile`). The
  salmon file of the water's region is asked for as soon as the region is known (`useSalmonAhead`), beside the region's rules.
- A page that is open by the rule book waits for DFO's answer (`useFinfishHold`). After 3 seconds the files on the device answer: the
  release's salmon file under the last DFO check kept (`salmonOnDevice`); the live answer takes over when it is in. With no answer at all
  the page is drawn after 10 seconds, as before.
- The map's own read of the salmon files keeps its place behind a tapped water's files (`extra`); a page that needs one raises it.
- A second review found "Open" for a moment on a step to another day or part, and after a lost answer; each has a test.

Measured on staging data with a slowed browser, one run each, Nitinat River (seconds from the start of the page):

| line | before | after |
|---|---|---|
| 4 Mbit/s | Open at 19.0, Closed at 21.8 | Closed at 18.7 |
| 1.6 Mbit/s | Open at 42.5, Closed at 49.2 | Closed at 43.4 |

The times are long because the test server sends the app unpacked; the difference is what counts.

## Owner
- [x] 2026-12-22 — Is it a bug that a river DFO closes first says Open, then Closed? (findings page, isbug-r15-lost-1). "yes", to "The page waits until it knows. If it cannot ask DFO, it says so above “Open”.
  You pick those words later." His note: "we should optimise load order for this to be as minimal as possible. "
