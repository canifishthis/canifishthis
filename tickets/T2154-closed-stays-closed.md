# T2154 — A wider "Closed" stays, also beside a DFO row the app can't read

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2154 | A wider "Closed" stays, also beside a DFO row the app can't read | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: both apps

Source: the review of T2114, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, keep “Closed”" on the card "Fix this small bug: “Check DFO” can replace a known “Closed”?": "If DFO adds a closing
  line the app can't read, a river that a wider DFO closure already shuts still says “Closed”."

## What was wrong
A new row on a river that the reader can't read, and whose words close something, says "check DFO" on its days. Where the river's own rows say
nothing of the fish that day, a wider place answers (the region). It may say "Closed", and "check DFO" hid that.

## What it does now
- Such a "check DFO" carries `w: 1`. In the release's build, in the feed's composition and in the app it gives way to a closure of the next
  answering place, as an ended DFO notice does (T2147). Everything else a wider place says stays hidden behind "check DFO".
- Only where the river says nothing else of the fish that day: a river's own opening beats a wider closure, so there "check DFO" stays.
- Only where the row names its fish and its days, and is a plain closing sentence, of a short list of words (`only_closes`), in every clause.
  Any other word ("rescinded", "but", "Monday", a limit)
  keeps "check DFO"; so does another new row at the place.
- A place the feed holds with no last answers keeps "check DFO" all year, as before (T549).

An app without this change skips `w` and says "check DFO", as today. A feed without it sends no `w`.

## Acceptance
- [x] A shared row case read by both languages (`dfo-rows.json`), a chain in the build, the feed and the answering place, the app's
  composition, and the worker's held row over two runs.
- [x] No answer of the saved DFO pages changed: in `python-vectors.generated.json` only the hand-written rows gained `w`.
