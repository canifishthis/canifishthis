# T2091 — A finished download is used at a start with no signal

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2091 | A finished download is used at a start with no signal | OPEN | — | the fix (app) |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-offline-start on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- Files that finished downloading are not used when the app opens with no signal. You close the app during a download and the phone finishes
  it. Then you open the app at the river with no signal. After an update, it opens the old rules, and does not say that newer ones are on
  the phone. After a first install, it does not open at all: “The first start needs a connection”, although the app had said “You can close
  the app. The download continues.”

## Work
- Keep the list of what is in the new version on the phone when a download starts. With no signal, use the new files only when all of them
  are there and whole. Also remember that newer rules exist, so that the notice does not vanish after a restart.

## Acceptance
- A test that fails today and pins this: The app finishes from the files it already has. If it cannot, it says that newer rules are waiting.

Size: S.
