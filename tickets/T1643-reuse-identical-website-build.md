# T1643 — Reuse the website build when nothing changed

Status: IN PROGRESS — the owner picked B (2026-12-22); built; a real staging deploy still has to show the reuse

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1643 | Reuse the website build when nothing changed | IN PROGRESS | — | one staging deploy that stores its build, one run again that reuses it |

Release: next release
Affects: repo only

Source: the owner, 2026-12-21, verbatim: "could we make the build more effiencent. like it should know which pages need to be
rebuilt. just so slow right now? seems cacheable in general"; then, on the two steps offered: "step 1 if nothing changed. i dont
like the renaming part to it tho.  i like step 2 but sounds like a lot to go wrong."
Owner, 2026-12-22, verbatim: "this was crazy long. we really need to improve this". Asked for the profile and the options
first; on the card "Which build speed-up should I make?" he picked "B: one machine, all the fixes" (over C, the pages split
over 8 machines, and A, the smallest fix).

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

## B: one machine, all the fixes (picked 2026-12-22)
- [x] **Bug first:** a page question with no answer in 4 s was stored as "still loading": on a slow start the first pages had
  the water's name and no rules, and every check passed (4 of 19,777 in a normal build; in the code since 2026-10-29). Now no
  answer in 60 s, or a failed one, stops the build, and each page is checked for its rules (`stops.test.ts`).
- [x] Each layout and theme was drawn twice (once to load its data, once to keep): the first complete drawing is kept.
- [x] The render threads draw while the main thread reads the waters, and 4 job threads (not 2) pack on GitHub's 4 cores.
- [x] Titles, region, gauge and other pages are checked before the wait for the water pages, and a bad water page stops the
  build when it is found.
- [x] Step 1 above: `deploy/staging/site-store.py`. The finished build is an artifact of the staging deploy's own run, kept
  one day, stored before the upload to Cloudflare. It helps a deploy run again after a failed upload or smoke; a new commit
  always needs a full build. Storing takes about 10 s, fetching, unpacking and checking every file about 1 min, for 1 GB.
- [x] Chrome is started once before the build (`smoke-staging.mjs --chrome`), so a missing browser shows in seconds.
- [ ] Seen on a real staging deploy: a full build that stores itself, then a run again that uses it.

Profile, GitHub's 4-core runner, 2026-12-22 (its CPUs differ about 1.6x: compare runs on one `lscpu` model): of 76 min, 71 is
drawing (314 ms a water) and packing (129 ms), 2 reading the waters, 3 the share pictures; the deploy's upload 1 min 46 s.
The same build before and after B, on one CPU model each: 74 to 51 min (AMD EPYC 7763), 47 to 33 min (Intel Xeon 6975P-C).
All 60,208 files of the site came out the same as before B, compared twice (before and after merging main).

The Mac's own page build in the release stays (it runs before the staging upload; GitHub can only build after). Removing it
is the owner's call.

## Not in this ticket
Step 2, rebuilding only the waters that changed: an idea the owner likes but finds risky; not approved. A page today also
carries the app's file names, the data release and the day, so all three would have to come out of the stored page first.

## Tests
The same inputs reuse the build; a change to any one part of the key, a damaged file or a missing store gives a full build.
