# T1961 — A problem report is saved on the device before it is sent

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1961 | A problem report is saved on the device before it is sent | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-25 (r60-weak-5).

| what was wrong | fix |
|---|---|
| a report was saved only after the send failed. On a line that never answers, "Sending" stayed for minutes, and closing the app lost the text | the report is saved first, then sent, and leaves the saved list when the server has it |
| the send had no time limit | each send stops after 30 seconds; the report is kept and goes later, as today when offline |

## Owner

- [x] 2026-12-25 — Is this a bug, with the fix "Save first, then send, and stop after 30 seconds. No new words."? Yes on the All findings page,
  with no note.

## Notes

- A report sent just as the app closes can reach the server twice with the same id; the server keeps it once.

## Test on the Mac

None before the merge. In the release pass: with a very bad network, send a report and close the app; later it is sent once.
