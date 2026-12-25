# T1795 — Split App.tsx and Shell.tsx, one job at a time

Status: IN PROGRESS — links, first download and updates built; goes into 1.1.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1795 | Split App.tsx and Shell.tsx, one job at a time | IN PROGRESS | — | the pull requests; then Shell.tsx |

Release: this release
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

`App.tsx` went from 911 to about 510 lines. All three jobs are moves: no words, looks or order changed. Tests: `useLinks`,
`useFirstDownload`, `loadingScreen`, `useUpdates` and `updatesLogControls`; 38 deliberate faults, all caught. The tests that read App.tsx's
source for these jobs read the new files, with the same assertions. Not verified on a real phone, part of the phone pass: a new install on
Wi-Fi and on mobile data, one held for Wi-Fi, a link tapped while it downloads, and an update put in use on the way back to the app.
