# T1643 — Reuse the website build when nothing changed

Status: OPEN — approved by the owner; starts after v1.1.0-rc.1 is done

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1643 | Reuse the website build when nothing changed | OPEN | — | measure, build |

Release: next release
Affects: repo only

Source: the owner, 2026-12-21, verbatim: "could we make the build more effiencent. like it should know which pages need to be
rebuilt. just so slow right now? seems cacheable in general"; then, on the two steps offered: "step 1 if nothing changed. i dont
like the renaming part to it tho.  i like step 2 but sounds like a lot to go wrong."

## What happens now
Every build renders all 19,777 water pages (881 s on the Mac for r-82fc4a03690c). GitHub's site job starts on an empty
machine and has no cache step, so a retry or a second deploy of the same thing renders everything again.

## To build
- Store a finished, checked website build under a key of everything that decides it: the code, the data release, the B.C. day
  the pages are built for, the site's address and settings, and the earlier snapshot it is compared with.
- The site job reuses a stored build only when the whole key matches. Anything different, missing or unreadable: a full build,
  and the log says which it was and why.
- A stored build is checked file by file against its recorded checksums before use, and the smoke still runs after deploy.
- No renaming: never patch the app's file names into stored pages (`relink-seo.mjs`) as part of this.
- Measured on GitHub's runner (4 cores, 15.6 GB), the full build of r-82fc4a03690c: 1 render thread ~97 min, 4 threads 45 min.
  `--threads auto` now takes 4 there. Still to measure: how long storing and fetching a finished build takes.
- Done with it: a build keeps one day from start to end (`buildClock.ts`). rc1's second try ran over B.C. midnight and was
  refused: the page in hand was light on Dec 21 and dark on Dec 22. Two builds of one day now show the same day everywhere,
  which reuse needs too.

## Not in this ticket
Step 2, rebuilding only the waters that changed: an idea the owner likes but finds risky; not approved. A page today also
carries the app's file names, the data release and the day, so all three would have to come out of the stored page first.

## Tests
The same inputs reuse the build; a change to any one part of the key, a damaged file or a missing store gives a full build.
