# T1730 — Saved spots: a failed read keeps the file, deleted photos stay deleted

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1730 | Saved spots: a failed read keeps the file, deleted photos stay deleted | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-22. Dawson said yes to each one on the All findings page (2026-12-22; no notes on them).

| hunt ref | what was wrong | now |
|---|---|---|
| r7-promise-2 | one failed read of a good spots file put it aside, and the next open read the copy one save older | the read is tried twice; if both fail the file stays, the list says so, and the next open reads it whole |
| r9-saves-2 | Android: with more photos than the backup holds, every save made the extra copies again | photos are taken newest first and no more copies are made after three that do not fit |
| r9-saves-3 | Android: a photo deleted while copies were being made was put back from its copy | the saved spots are read again before a photo is put back |

- The words when a read fails are the sentence the app already had, without its middle: "The saved spots could not be read. Nothing was
  overwritten."
- Only a file whose contents are damaged is set aside, as before; bytes that are no text count as damaged.
