# T1682 — Facts, names and failed files stay on the page after they should be gone

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1682 | Facts, names and failed files stay on the page after they should be gone | IN PROGRESS | — | the pull request |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| r2-open-2 | Back to a creek with no name kept the last river's name on Conditions, Facts and Map |
| r4-again-2 | and its length and water temperature on Facts. Both: a question that is not asked now holds nothing (`useAsync`), which also covers r4-again-1 (the place line) |
| r2-net-3 | a short signal loss left Facts, run timing and lake depths failed for good. They, the flow colours and a stream's map card are asked again when the line returns; the ones with a message have the Try again button of the Rules page; a lost line is no longer called an error in the app |
| data-release-5 | one failed download left the flow colours out until a reload: a failed read is no longer kept |
| r2-open-4 | (phone) "Show on map" and a tapped link closed the lake and went nowhere: the second move, and the map framed on the lake, now wait for the close |
| core-b-3 | the runs table said pink salmon are in the water in the wrong year. It now follows the year, as the map does. The words "odd years only" beside the run wait for the owner's pick |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
