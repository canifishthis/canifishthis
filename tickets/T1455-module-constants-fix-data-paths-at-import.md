# T1455 — Module constants fix curated and generated paths at import (the T1454 kind, ~50 places)

Status: OPEN — filed 2026-12-07 from the T1454 review; left (Claude): fix the review-app ones first, then a guard

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1455 | Module constants fix curated and generated paths at import (the T1454 kind, ~50 places) | OPEN | — | review-app constants first, then the rest and a scanner |

Release: next release
Affects: repo only

Source: the independent review of T1454 (#678), 2026-12-07. T1454 fixed one constant (`covered.DEFAULT_OVERRIDES`);
the review listed every other module-scope `= CURATED.…` / `= GENERATED.…` assignment, each fixed to the root active at
first import. In one process with one root nothing changes; where the root moves (the review app's T422 sandbox, a
test's `curated_root` / `generated_root`) the module reads the other tree, a mix the sandbox promises never to make.

## Where (from the review; check each again before changing it)
- Same file as T1454, and in the sandbox app itself (first): `regs/dfo_salmon/dossier.py:30` `OVERRIDES`;
  `tools/curation-review/backend/reuse.py:48,57,64,65,68` (`ENTRIES_DIR`, `OVERRIDES_PATH`, `SPLITS_JSON_PATH`,
  `ROW_IMAGES_DIR`, `MARKS_PATH`; `app.py:160` `WRITE_THROUGH` pins `MARKS_PATH`); `evidence.py:36-37`.
- Other curated: `regs/dfo_salmon/{dossier.py:28-29, match.py:54, entries.py:52, wording.py:57}`,
  `regs/review/slough.py:29`, `atlas/build.py:283-285`, `atlas/waters/added_lakes/ingest.py:24`,
  `gauges/{matches.py:99,110, review.py:60, feed/datum.py:46, consume/tidal.py:50,92, consume/diversion.py:39}`.
- Generated (matter only under `GENERATED_ROOT`): about 30 in `deliver/`, `regs/dfo_salmon/`, `tools/audit/tidal_*`,
  `runtiming/feed/release.py`, `build.py`, `release.py`, the review backend's `awaiting_water.py`, `preverify.py`.

## Done looks like
- Each becomes a call-time lookup (a function or a read inside the function that uses it); no answer changes with
  one root (diff the reach run's bindings for the curated ones that bind, AGENTS 63).
- A scanner test fails on a new module-scope `CURATED.` / `GENERATED.` path (beside `pipeline/tests/anchors.py`),
  with its own allowance list, each entry with a reason.
- `marks.jsonl` stays the review app's only (A8): `MARKS_PATH` moves to call time, nothing writes it differently.

Model: Opus for the curated readers that bind (dossier, match, reuse), Sonnet for the rest. Size: M. Owner: no.
