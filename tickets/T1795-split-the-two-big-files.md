# T1795 — Split App.tsx and Shell.tsx, one job at a time

Status: OPEN — nothing built yet; merges after 1.1.0 is cut

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1795 | Split App.tsx and Shell.tsx, one job at a time | OPEN | — | all of it |

Release: next release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 5 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"

## Work

The start-up file and the main screen file hold many jobs each, and the main screen file is in 19 confirmed bugs. One job
moves out at a time, each with its own test and its own pull request, never one big rewrite. Links go first (with T1794),
then updates, then the first download. What an angler sees does not change.
