# T1329 — Review the name variants the T1328 sources found, with the owner

Status: OPEN — 542 proposals in `data/generated/research/T1328/names/proposals.json` (main checkout; git-ignored, on this machine only); next: an agent walks them with the owner, kind by kind

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1329 | Review the name variants the T1328 sources found, with the owner | OPEN | — | walk the 542 proposals with the owner (kind by kind, high value first), then write the accepted ones; owner: see ## Owner |

Source: owner 2026-11-30, on the T1328 research: "have the subagent look out for missing name variants listed in any" and,
on the result, "add all these to a ticket with enough info an agent could later help me go through them all".

## What the file holds
`data/generated/research/T1328/names/proposals.json` (main checkout; git-ignored, on this machine only): `{_about, proposals: [...]}`. Each proposal: `n` (row number), `lane` (which
T1328 research lane found it), `kind`, `item_id` (our water), `our_name`, `source_name` (the name the source uses),
`source`, `detail` (the lane's evidence: record ids, distances, record counts, notes). NOTHING in it is accepted.
Regenerate (when a lane adds rows): `.venv/bin/python -I data/generated/research/T1328/names/merge.py data/generated/research/T1328/names/proposals.json`; each lane's
raw file, scripts and report are under `data/generated/research/T1328/<lane>/` (main checkout, git-ignored).

| kind | rows | what it is | value |
|---|---|---|---|
| indigenous / former name | 11 | an older English name of a water now named in an Indigenous language (ts'uḵw'um ← WILSON CREEK) | high: anglers search the old name |
| other name | 88 | a different name for the same water (Uchuck Creek for Ca'aqu'a Creek; Kalum / Kitsumkalum Lake), or a tributary coded on the main stem (CHILLIWACK/VEDDER) | high, check each |
| check | 25 | the lane could not say which; read the evidence | mixed |
| two waters | 5 | one source name for two lakes ("Joan - Cleo Lake") | low |
| spelling | 104 | accents, apostrophes, typos (Bob's / Bobs Lake; Barrière / BARRIERE); mostly PSCIS typos | low: search already folds accents? check `searchKey` first |
| likely another water | 314 | a feature on our line named after a different water (a dam named for the next creek) | low: skim, expect rejects |

Lanes: barriers 425, species 61, access 48, lakes 4, streams 4 (the streams lane was still running at filing; rerun the merge).

## How to review (for the agent)
1. Read the owner one kind at a time, high value first, a page of 10-20 rows each: our name, source name, source, the
   evidence in one line, your recommendation (accept as a search name / accept as the shown name / reject). Lead with the
   rows you are unsure of; batch the obvious ones ("these 40 spelling rows are accents only: accept all as search names?").
2. Record every answer in this ticket's `## Owner` block the turn he gives it (verbatim), with the row numbers it covers.
3. Write the accepted rows. Two homes, and the difference matters:
   - `data/curated/waters/found_names.json` (via `python -m pipeline.tools.mined_names`, the review app's Names tab and its
     marks; see `data/curated/waters/README.md`): a found name is a LABEL and a search name; it never groups lines. The
     default home for a variant.
   - `data/curated/waters/name_variants.json` (authored, hand edits, AGENTS A2 back-up + diff): a variant here can GROUP
     lines into one item (its `target.blks`), which changes items, so a reach-binding diff against live is required before
     promotion (AGENTS 63, memory "Registry change → entry resync"). Only where the owner wants lines joined.
   - `display: true` makes it the name shown; default false (a search name). Never replace an Indigenous name with its
     old English one as the shown name.
   Never touch `data/curated/review/marks.jsonl` (AGENTS A8): only the review app appends to it.
4. Check before asking: is the variant already reachable (search folds case and accents: `core/src/searchIndex.ts`
   `searchKey`)? Then it is a no-op; say so and skip it.
## Acceptance
Every row has an answer (accept / reject / no-op) recorded here; the accepted ones are written and a search for each
finds its water (a test on the release's search index). Depends: T1328 research files. Size: M. Owner: yes (each call).

## Owner
- [ ] 2026-11-30 — Walk the 542 name proposals with an agent (kinds above, high value first). Default until then: none written.
