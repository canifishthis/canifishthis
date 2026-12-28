# T1166 — A synopsis feed: its whole job is to notice when the province changes the book (text, not bytes) and raise an item

Status: PARTIAL — 0609073b0: the check, the pin and the `pipeline reports` source are built; the weekly worker run is built (9d4145c47, #1094); new-book detection (cloud PR); left (Claude): merge it, then watch the first Monday run after the next staging RC deploys the worker

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1166 | A synopsis feed: its whole job is to notice when the province changes the book (text, not bytes) and raise an item | PARTIAL — check, pin, reports source, weekly worker run built; new-book detection in review | 0609073b0, 9d4145c47 | merge the new-book PR; watch the first Monday run after the next staging RC |

Release: this release
Affects: data

Source: owner 2026-11-25 night (planning chat), verbatim: "we could have a synopsis feed that entire job is
fetch synopsis hash and making sure the pdf hasnt changed. because that triggers us updating stuff." It came from
T1157: the book on gov.bc.ca was republished (made 2026-07-29, edited 2026-08-25) and nobody noticed for three
months. Related: T1157, T1156, T412 (the slow-feed pattern), the memory notes `synopsis-pdf-not-byte-identical`,
`no-github-schedules`.

## Work
1. NOT a byte hash: the served file's bytes move from day to day with no change in the book (measured
   2026-09-16 / 17 and again 2026-11-25). Compare (a) the PDF's own creation and edit dates and (b) a hash of each
   page's extracted text, against a small tracked pin (page, text hash, dates, date pinned) made from
   `data/source/fishing_synopsis.pdf`. The nine region PDFs are checked the same way (T1156's pins).
2. A change raises one item in `pipeline reports` ("the synopsis changed: PDF pp. …") and a line for the owner;
   it changes no data by itself. The text layer of this PDF mixes rows (a hidden overlaid layer), so the item
   says "changed pages", and the reading is done on rendered pages (T1157's method).
3. Runs with the weekly feed through the feeds worker's button-run workflow (never a GitHub schedule). A fetch
   failure is a shown failure, not "unchanged".

## Acceptance
Fed the 2026-11-25 gov.bc.ca copy it reports the 37 changed pages; fed the repo copy it reports none; a fetch
error is reported as an error (tests for the three). Severity: medium. Model: Sonnet. Size: S. Owner: no.

## 1.0.1 (2026-12-16)
Built: `pipeline/synopsis_feed.py` (`pin`, `check`), the pin `data/source/bc_copyright/fishing_synopsis.pin.json`, and the `synopsis` source of `python -m pipeline reports`. Fed the repo book it reports none; fed gov.bc.ca's 2026-08 copy it reports 36 changed pages by text hash (the ticket's 37 was read by eye on rendered pages; the list is pinned in `pipeline/tests/test_synopsis_feed.py`), plus the PDF's new dates; a fetch error is an error. Left: the weekly run through the worker's button-run workflow.

## The weekly run (2026-12-18, cloud)
Owner, 2026-12-18, verbatim: "I think number 2 is just a worker change that emails me right? Thoughts?" Nearly: the
worker cannot read the PDF's page text (that needs PyMuPDF), so it starts a small workflow that does. Built:
`.github/workflows/feeds-synopsis.yml` (manual only; `check --json`, the result to `private/feeds/synopsis/check.json`,
staging only, the `feeds` environment's R2 keys), `app/workers/feeds/src/synopsis.ts` and the cron `10 11 * * *`: every
day the worker reads the result; Monday's run starts the week's check (`week` input; once more after 6 h if no result
landed, then "has not finished"). It emails, in the daily digest: a changed book once per change (served edit date +
pages), each run that could not read the book, a refused start once a week (the production worker is refused until
the owner enables the workflow's production target), and "start it by hand" with no token. A second-agent review's fixes are in.
`POST /run/synopsis` runs the look by hand. The first run reports the August 2026 book's 36 pages until T1179 adopts it
and the pin is redone (`python -m pipeline.synopsis_feed pin --pdf <the new book>`). Not run here: the workflow on
GitHub, the deployed worker, a real email (no secrets in the cloud).

## A new book (2026-12-22, cloud)
Owner, 2026-12-22, verbatim: "could we make worker detect when next year raneg book is released and notify me?"
Gap found: the check read one fixed address and said any difference as an edit. Now `check` reads the Province's
fishing regulations page (`PAGE`) for the whole-book links and their years, checks the newest one it links (a new
address too), and compares the years each book names (title, else cover) with the pin's new `book` / `valid_to`
(2025-2027, 2027-03-31). The worker emails "A NEW fishing book is out: <years>" once per book, apart from an edit, and
(proposal) "No new fishing book yet" once a week from 45 days before the app's book ends, and after. Result format
`synopsis-check/2`; a /1 result is read as none yet. Read live on 2026-12-22: the page links only the 2025-2027 book.
