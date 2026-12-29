# T2129 — Saved satellite on its own part, a new closure at once on phones, "offline" said right

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2129 | Saved satellite on its own part, a new closure at once on phones, "offline" said right | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: the second bug hunt of 1.1.0 (x5-1, w2-1, w2-2). Owner 2026-12-29: yes.

## What was wrong
- A saved satellite stretch was known by its part's section numbers. A data release numbers them anew, so the tick could show on another
  part of the river, where nothing is saved (30 of 1,804 parts between two staging releases).
- The phone's fetch drops "no kept copy", so its own cache could answer with a five minutes old file: a new closure was in the bell and not
  on its river's page for up to an hour.
- The phone's words for no connection were not known, so no signal was taken for a fault: a visit's flow said "failed", not "offline".

## What changes
- The part's name decides. A save of app 1.0.0 has no name: its number counts only where the saved outline lies in the part's box.
- On phones a read that wants no kept copy also says so in a header (`freshFetch`).
- "fetch failed: …" from the phone's fetch is the environment's.

## Left as it is
- A stretch saved by app 1.0.0 shows as "saved on another part" on its own part after a data release: its numbers are nobody's then. The
  picture still draws on the map.
- Two creeks behind a lake miss the Similkameen's notice (x3-2): built on PR 1497, which waits for 1.1.0 to be out.
