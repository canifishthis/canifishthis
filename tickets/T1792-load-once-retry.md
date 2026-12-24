# T1792 — Load once, but try again after a failure: one helper

Status: OPEN — waits for pull request 1199

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1792 | Load once, but try again after a failure: one helper | OPEN | — | all of it, after 1199 |

Release: this release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 3 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"

## Work

Each piece of code writes its own "load once and keep it" (`x ??= promise`), and six of them kept a failed download for
good. Four are fixed in 1199, two in 1172.

1. One small helper that keeps a loaded answer and forgets a failed one, with its test.
2. The places that write it by hand use it.
3. A check that new code uses it.
