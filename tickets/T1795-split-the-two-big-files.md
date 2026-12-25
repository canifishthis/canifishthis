# T1795 — Split App.tsx and Shell.tsx, one job at a time

Status: IN PROGRESS — links and first download built; goes into 1.1.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1795 | Split App.tsx and Shell.tsx, one job at a time | IN PROGRESS | — | the pull requests; the updates job, after #1270 |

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
- [ ] Updates: after #1270, which changes the same lines and needs a Mac test first.

`App.tsx` went from 911 to about 690 lines. Both jobs are moves: no words, looks or order changed. Tests: `useLinks.test.tsx`,
`useFirstDownload.test.tsx`, `loadingScreen.test.tsx`; 20 deliberate faults, all caught. The tests that read the loading
screen's source now read `loadingScreen.tsx`, with the same assertions. Not verified: a first start on a real phone (a new
install on Wi-Fi and on mobile data, held for Wi-Fi, and a link tapped while it downloads): part of the phone pass.
