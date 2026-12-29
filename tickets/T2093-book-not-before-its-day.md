# T2093 — A release refuses a rule book that has not started yet

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2093 | A release refuses a rule book that has not started yet | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: repo only

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-next-book on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
  Only the first step is approved. Switching by the book's first day in the app is a choice for later.

## What was wrong
- If the next rule book is released before April 1, its rules apply at once. The next book starts on April 1, 2027. If its data goes out on
  March 25, so that phones have it in time, the app uses the new rules for March 25 to 31 and says that they are up to date.

## What it does now
- Production refuses a release whose rule book has not started. The first day is read off the cover of the PDF in that release and
  compared with today in B.C. A first day that cannot be read is a refusal too. There is no way around it.
- `release --prod` asks before the id is typed (its `--dry-run` says it too), and `deploy/prod/upload.sh` asks again before it
  sends anything. Staging is not asked, so the next book can be checked there early. A rehearsal bucket is told and goes on.
- The yearly steps (`docs/runbooks/annual-synopsis.md` steps 11 and 12) say: production on April 1, never before.
- The December 2026 book of 1.1.0 is a new print of the 2025-2027 book. Its cover says April 1, 2025 through March 31, 2027, so its
  first day is April 1, 2025 and it is accepted today. The next book is accepted from its own first day, expected April 1, 2027.

## Not done, for later
- The data does not hold the first day, so phones cannot load the book early and change over by themselves (the owner's choice).
- `deploy/prod/site.sh` does not ask: website pages built on the next book and deployed early would show its rules. The yearly steps
  say so in words only.

## Work
- Now: the release refuses a book that has not started, and the yearly steps name the day. Later: the data holds the first day, so that
  phones can load the book early and change over on April 1.

## Acceptance
- A test that fails today and pins this: The app does not show a book’s rules as today’s before the book’s first day.
- `pipeline/tests/test_release_book_gate.py`: March 25 and 31, 2027 refused, April 1 accepted; the repo's own book accepted from
  April 1, 2025; the day is B.C.'s; an unreadable book refused; the upload stops, a rehearsal goes on.
- `test_release_command.py::test_prod_refuses_a_book_that_has_not_started_before_the_id_is_typed`.
- Run by hand 2026-12-29: the shrunk copy that a release ships, made from the December book, gives April 1, 2025 and is accepted.
- Not checked: a real `--prod` or upload run (the owner's), and the next book's cover, which is not out yet.

Size: S.
