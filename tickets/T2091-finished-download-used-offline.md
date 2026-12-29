# T2091 — A finished download is used at a start with no signal

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2091 | A finished download is used at a start with no signal | IN PROGRESS — built, in its pull request | — | the merge |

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

## What it does now
- When files are handed to the phone's own downloader, the server's list of that version is kept beside them (`release/coming`).
- A start that cannot read the server's list looks at it. When every file is there, the app installs from the phone alone: an update is put
  in use and said once, a first install is set up and opens. Each file is held to its sha256.
- One file missing: nothing is touched, the old rules open, and the finished files stay for the next start. A file that is not whole: the
  same, and the failure is reported. A first install still says that it needs a connection.
- The list goes once its version is in use, or the server names another version.
- The app also keeps that a newer version is out and why it is not in use. A start with no signal says it again with the known words:
  waiting for Wi-Fi, "Update the app to get new regulations", or in More "newer data is available". A download that was under way reads
  "waiting for Wi-Fi" until a check answers. "Download now" then reads the server's list first.
- Not covered: a version whose map letters and signs changed and come without their pack (about 780 small files). It waits for a signal.

## Acceptance
- A test that fails today and pins this: The app finishes from the files it already has. If it cannot, it says that newer rules are waiting.
  Done: `app/tools/release-boot.test.ts` "(T2091)" (6 tests) and `app/packages/data/src/update/service.test.ts` "(T2091)" (5 tests). Nine of
  the eleven failed on the old code; the other two guard that an old list or notice is dropped.
- Not checked: a real phone. An iPhone may finish by itself when the system wakes the app (not tested).

Size: S.
