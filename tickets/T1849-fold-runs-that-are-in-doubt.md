# T1849 — Fish runs start folded where the fish map says the fish cannot get there

Status: IN PROGRESS — built; the owner picked the look and the words

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1849 | Fish runs start folded where the fish map says the fish cannot get there | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, round 11 (r11-gaps-1), confirmed by the owner on the findings page.

## What was wrong
On 1,307 waters Facts said two things. "Salmon go up: Cannot swim up", and lower on the same page a calendar of salmon runs. Example:
Alta Creek at Whistler. The first comes from known barriers. The runs can be a whole watershed's, or a stream count from any year.

## What changes
Neither is dropped, because the app does not know which one is right. "Fish runs here" starts closed there, with the doubt under its title:
"Not sure: salmon and steelhead may not get up this creek." Opened, the reason stands above the calendar: "The app's fish map says that
salmon and steelhead cannot swim up this creek. The runs below can be for a bigger area, or from old counts."
Only the fish that the map speaks against are named. A water whose fish do get up is as before (`runsDoubt`, core `infoReach.ts`).

## Not here
A fish that gets up only the lower part of a river keeps its runs open: the runs are true there.

## Owner
- [x] 2026-12-23 — Is it a bug that Facts list salmon runs where salmon cannot swim up? (r11-gaps-1) "yes fix it but we can make it
  collapsible when unsure instead? usually this means old data surveys before dams etc.."
- [x] 2026-12-23 — Closed list with a short note (A, recommended), open list with the note (B), or as today (C)? (q-words-68) "A: Closed at first, with 'Not sure'".
