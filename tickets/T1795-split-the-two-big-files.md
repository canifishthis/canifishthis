# T1795 — Split App.tsx and Shell.tsx, one job at a time

Status: IN PROGRESS — App.tsx and four jobs of Shell.tsx are merged, in 1.1.0; the last two jobs come after it

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1795 | Split App.tsx and Shell.tsx, one job at a time | IN PROGRESS | — | Shell.tsx: the jobs not ticked below |

Release: next release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 5 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"
- [x] 2026-12-24 — Dawson, told that fixes 1, 2 and 5 are a risk before the release and that the cutoff may move: "Yes we should add it"
  (they go into 1.1.0)

## Work

The start-up file and the main screen file hold many jobs each, and the main screen file is in 19 confirmed bugs. One job
moves out at a time, each with its own test and its own pull request, never one big rewrite. Links go first (with T1794),
then updates, then the first download. What an angler sees does not change.

- [x] Links: `apps/mobile/src/useLinks.ts` (what a link, a notice tap or a saved start opens, and the lines it says).
- [x] First download: `apps/mobile/src/useFirstDownload.ts` (may the release be downloaded now: the questions and what an
  answer keeps) and `apps/mobile/src/loadingScreen.tsx` (the screen before the app).
- [x] Updates: `apps/mobile/src/useUpdates.ts` (the update service, the one restart, what the launch after it says, a page the
  server has moved on from) and `updatesLogControls.ts` (the Updates log's levers). #1270 does not change these lines, so this did not wait.

`Shell.tsx`, each in `packages/ui-native/src/shell/` (2026-12-28):

- [x] What is fetched before it is asked for: `useReadAhead.ts` (the release's files behind the map, the open water's other regions, the
  parts loaded later, and when the map may ask for its closures and its bait & fly marks).
- [x] The room the map has between its bars: `useMapRoom.ts` (the heights, where the credits stand, the open key's ceiling).
- [x] The bell: `useBell.ts` (the in-season changes, DFO's notices, the update waiting, and what a press on a row opens).
- [x] What opens by itself, one at a time: `usePopups.ts` (the walkthrough, the bell, the app update, the new data, an unfinished spot).
- [ ] After 1.1.0: the tap that opens a water and the page shown over the map (`tapCue`, `paneHold`, the Facts window). Its timing can only be
  seen on a phone, and it was mended on the Mac's phones many times (T498, T716, T717, T1506, T1629).
- [ ] After 1.1.0: the block of sheets at the end of the file. Two guards read it in `Shell.tsx` (`screen-boundary`, `back-layers`) and would
  have to change with it.

32 deliberate faults in these four files, all caught by their tests. `Shell.parts.shell.test.tsx` holds what the Shell hands each of them.

`App.tsx` went from 911 to about 510 lines. All three jobs are moves: no words, looks or order changed. Tests: `useLinks`,
`useFirstDownload`, `loadingScreen`, `useUpdates` and `updatesLogControls`; 38 deliberate faults, all caught. The tests that read App.tsx's
source for these jobs read the new files, with the same assertions. Not verified on a real phone, part of the phone pass: a new install on
Wi-Fi and on mobile data, one held for Wi-Fi, a link tapped while it downloads, and an update put in use on the way back to the app.
