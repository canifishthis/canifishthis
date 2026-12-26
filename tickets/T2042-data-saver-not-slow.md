# T2042 — Data Saver is not called a slow connection

Status: IN PROGRESS — branch fix/T2041-alerts-channel-and-slow-bar

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2042 | Data Saver is not called a slow connection | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-26 (r108-setup-4).

| what was wrong | fix |
|---|---|
| with Data Saver on, a bar on every screen said "Slow connection. Showing saved data." on a fast line | no bar for Data Saver; the app still loads less ahead of time |
| Data Saver was looked at before the line, so a slow line could not be told from a good one | the line is looked at first: with Data Saver on and a slow line, the bar shows |

## Owner

- [x] 2026-12-26 — isbug-r108-setup-4: yes, "The bar shows only when the connection is slow."

## Test on the Mac

None.
