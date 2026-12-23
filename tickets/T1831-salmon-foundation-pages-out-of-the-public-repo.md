# T1831 — Take the saved Salmon Foundation pages out of the public repo

Status: IN PROGRESS — the pull request that removes the pages

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1831 | Take the saved Salmon Foundation pages out of the public repo | IN PROGRESS | — | the pull request merges; the Mac copies its pages out before it pulls |

Release: this release
Affects: repo only

Source: the licence and privacy review of 2026-12-22. The owner, 2026-12-22, verbatim: "why are they in the repo?" Asked on the
findings page "How should the three pages be removed?", he picked "Delete the files only" (2026-12-23), not "Delete, and rewrite
the history".

## What was wrong
`data/source/psf/run_timing/` held three saved pages of the Pacific Salmon Explorer: `run-timing.html`,
`catch-and-run-size.html` and `biological-status.html`. The permission on file covers "derived run-timing curves and CU-based
reach assignments, shipped in the free app" (T162), not the pages. They were committed on 2026-09-09 (ac6de14b3), before the
permission. `data/.gitignore` (2026-10-24, f1fe591eb) and `.gitignore` (2026-11-05, 772fbf4f0) each got a line for them, but
git keeps a file that it already tracks.

## Work
1. Take the three pages out of git. `timing.json` (the parsed data) and `fetched.json` (the fetch and permission record) stay.
2. `NOTICE` says what the folder holds now.
3. A test fails if git tracks anything in that folder but those two files.

## On the Mac
Pulling the merge deletes the three pages from the checkout. Copy them out first and put them back after: git ignores them
there. Only `pipeline.runtiming.parse` and `pipeline.runtiming.generate.extract`, both run by hand, read one of them
(`run-timing.html`). If the copies are lost, `python -m pipeline.runtiming.fetch.explorer` fetches today's pages, which may
differ from those of 2026-09-08, and writes over the tracked `fetched.json`.

## Acceptance
- `git ls-files data/source/psf/run_timing` lists `fetched.json` and `timing.json` only, and `timing.json` has not changed.
- The run timing tests pass without the pages.

Not covered: the pages stay in old commits and version tags, by the owner's choice.

Size: S. Owner: no.
