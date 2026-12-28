# T1994 — The bell waits for the file that says which waters a notice is on

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1994 | The bell waits for the file that says which waters a notice is on | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-25 (r82-lost-3).

| what was wrong | fix |
|---|---|
| on a first visit with a weak line `matches.json` did not come: "Notifications" opened by itself and said "Not on the map yet" of 24 notices that are on the map | the answer says that the file is lost (`linksLost`), and the list takes in no notice until it comes. It is asked for again after 30 seconds (T1658) |
| the list would say "No notifications" meanwhile | it says "In-season changes did not load", the words of the water pages (q-words-4). A proposal in this place |

A file that came and that this app cannot read is not waited for: every change stays in the bell's list (T673).
Not in it: a phone that has an older copy of the file, and loses the new one, can still say it of a notice posted since.

## Owner

- [x] 2026-12-25 — r82-lost-3, "The app waits for the small file before it opens the list or says “Not on the map yet”." Yes.

## Test on the Mac

None.
