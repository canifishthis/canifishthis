# T1791 — GitHub checks the code that only phones use

Status: OPEN — nothing built yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1791 | GitHub checks the code that only phones use | OPEN | — | all of it |

Release: this release
Affects: repo only

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 4 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"

## Work

1. Every pair of files that differs between web and phone is type checked against one shared declaration, not only by name.
   The review checked all 84 pairs by hand and every one fits.
2. The Kotlin and Swift files (about 3,000 lines) are compiled on GitHub when they change.
3. Phone-only app files that no test names get one, `notify.native.ts` first (it sends the notifications).
