# T1944 — "No ice fishing" stands at the top of the page in winter

Status: IN PROGRESS — built; the look waits for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1944 | "No ice fishing" stands at the top of the page in winter | IN PROGRESS | — | the owner's pick of the look, then the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 49, `r49-newyear-2` (2026-12-24).

## The question
On 88 lakes the book says "No Ice Fishing" (Courtney, Jacko, Pennask). In winter their page said "Open" in green and "5 a day".
The ban stood only far down the page, under Methods. That was not wrong, but a person who reads only the top could miss it.

## Built
- `ice.ts` `iceBanOf`: from November 1 to April 30, on an open day, the words "No ice fishing" stand by the game fish's answer. The
  ban is the day's own (`GearAnswer.ways`), where a rule bans the way itself. The lake stays green and open.
- Not said at the top: on a closed day, on a water DFO closes, and on fly-only water, whose own words say more.
- `YearStrip.tsx`: look A, "✕ No ice fishing" under "Open". Beside the bar it takes no extra height.
- No data build is needed.

## Looks (the pictures: project files, bug-fixes/questions/ice-fishing/)
A under the answer (built), B under the block's name, C a red box beside the name.

## Owner
- [x] 2026-12-24 — q-words-103, "Say “No ice fishing” at the top of these 88 lakes?": a, "Yes, from November to April".
- [ ] 2026-12-24 — the look: A, B or C. Default: A.
