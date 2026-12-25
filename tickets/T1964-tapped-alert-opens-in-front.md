# T1964 — A tapped alert or link opens in front of an open page

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1964 | A tapped alert or link opens in front of an open page | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r78-press-1).

| what was wrong | fix |
|---|---|
| with a page of More, the bell, Layers or "Which day?" open, a tapped alert opened its river under it: the tap looked dead | every open page and sheet closes first, for an alert, a link, a notice and a gauge's dot |

## Owner

- [x] 2026-12-25 — Is this a bug, with the fix "The app closes every open page before a tapped alert or link opens. A report that you did
  not finish is kept. No new words."? Yes on the All findings page, with no note.

## Notes

- A shared spot's question and the App update notice open over the screen, so they close nothing.
- An unfinished report is kept by T1707. A spot being written is still asked about first (T1709).
- An alert half made in More, Notifications, and a pin just dropped, are not kept.
- Not here: a folder name being typed on Spots stays open under the river. It hides nothing.

## Test on the Mac

None before the merge. In the release pass: open More, About, lock the phone, tap a gauge alert: the river is in front.
