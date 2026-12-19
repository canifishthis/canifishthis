# T1329 — Review the name variants the T1332 sources found, with the owner

Status: OPEN — 542 proposals in `data/generated/research/T1332/names/proposals.json` (main checkout; git-ignored, on this machine only); next: an agent walks them with the owner, kind by kind

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1329 | Review the name variants the T1332 sources found, with the owner | OPEN | — | walk the 542 proposals with the owner (kind by kind, high value first), then write the accepted ones; owner: see ## Owner |

Release: future
Affects: data

Source: owner 2026-11-30, on the T1332 research: "have the subagent look out for missing name variants listed in any" and,
on the result, "add all these to a ticket with enough info an agent could later help me go through them all".

## Where it is
542 proposals: `data/generated/research/T1332/names/proposals.json` (main checkout, git-ignored, this machine only; rebuilt
by `names/merge.py` there from each lane's file). Kinds: indigenous / former name 11, other name 88, check 25, two waters 5,
spelling 104, likely another water 314. The reviewing agent reads `names/REVIEW.md` beside it first: the fields, the
value of each kind, how to page them to the owner, and where an accepted name is written (`found_names.json`, a label, by
default; `name_variants.json` only to join lines, with a reach-binding diff, AGENTS 63; never `marks.jsonl`, A8).

## Acceptance
Every row has an answer (accept / reject / no-op) recorded here; the accepted ones are written and a search for each
finds its water (a test on the release's search index). Depends: T1332 research files. Size: M. Owner: yes (each call).

## Owner
- [ ] 2026-11-30 — Walk the 542 name proposals with an agent (kinds above, high value first). Default until then: none written.
