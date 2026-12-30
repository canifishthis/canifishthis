# T2130 — A release replaced on staging is sent again, the Makefile is tested, one DFO row no longer stops the build

Status: IN PROGRESS — built, in its pull request; the Mac tests it.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2130 | A release replaced on staging is sent again, the Makefile is tested, one DFO row no longer stops the build | IN PROGRESS | — | the Mac's test, merge |

Release: this release
Affects: repo only

Source: the second bug hunt of 1.1.0 (h7-1, h7-2, r1-2). Owner 2026-12-29: yes.

## What was wrong
- `release --staging` said "already on staging" from the ledger alone. When a newer release had replaced it, staging kept the newer one.
- A pull request that changes only the Makefile ran no test, though `test_makefile.py` reads it.
- A DFO row such as "No fishing for adult chinook" was refused, and so was the "check DFO" rule put in its place, since it carried the same
  words: the data step stopped (against ruling D6).

## What changes
- The release asks what staging serves and sends the release again when it is another one. Staging that cannot be read stops the run.
- The Makefile is in the pipeline's CI area.
- Where the words themselves are refused, the place's rule says "row" and keeps DFO's words in its reason.

## For the Mac
Rerun `release --staging` for the release staging serves: it says "already on staging" and uploads nothing.
