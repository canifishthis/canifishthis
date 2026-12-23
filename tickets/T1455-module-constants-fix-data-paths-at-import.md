# T1455 — Module constants fix curated and generated paths at import (the T1454 kind, ~50 places)

Status: PARTIAL — left (Claude): the 45 in the scanner's ALLOWED list (8 curated, 37 generated) and `app.py` `WRITE_THROUGH`; built: the review app's curated readers, the DFO dossier, the gauges and the tidal audit tools read at call time, and the scanner (cloud, owner 2026-12-17: "Yes do that with the 3 tickets.")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1455 | Module constants fix curated and generated paths at import (the T1454 kind, ~50 places) | PARTIAL | — | the 45 in `test_t1455_import_time_paths.py` ALLOWED, then `WRITE_THROUGH` |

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

## Built (2026-12-17, cloud)
- `reuse.py`: `entries_dir()`, `overrides_path()`, `splits_path()`, `row_images_dir()`, `marks_path()` replace the five
  constants; every reader (backend, `regs/review/gate.py`, tests) calls them. The marks commit still writes only the
  marks store (the T185 pin reads the new text). `evidence.py`: `row_boxes_path()`, `raw_data_path()`. `dossier.py`:
  `entries_dir()`, `splits_path()`, `overrides_path()` (and `splitwork.py`, its importer).
- `pipeline/tests/test_t1455_import_time_paths.py`: fails on a new module-scope `CURATED.` / `GENERATED.` path in
  `pipeline/` or the review backend, and on an ALLOWED entry that is gone (the list only shrinks); a mutation test; a
  test that the moved readers follow a root moved after import.
- Review (independent, 2026-12-17): function defaults are scanned too (`_check_vintage`'s `bundle`). Not seen by the
  scanner: constants derived from an allowed one (`reuse.REGISTRY_PATH`, `GRAPH_PKL_PATH` = `_BUILD / …`, `entries.py`
  defaults from `ENTRIES_DIR`): they move with their root constant. The root-move test checks the curated readers;
  `row_images_dir()` (generated) is not in it.
- Not changed: `app.py` `WRITE_THROUGH = _wt.from_env(reuse.marks_path())` is still decided once at import (the app is
  started with its root; the tests re-import it per sandbox). No answer changes: one root gives the same paths.

## Built (2026-12-22, cloud): `pipeline/gauges` and the tidal audit tools
Owner, 2026-12-22, on building the small tickets as pull requests to check: "yes you can do those 3 items. we still need
more streams to do at same time".
- `matches.match_path()` / `promote_paths()`, `review.review_path()`, `tidal.tidal_path()` / `backwater_path()`,
  `diversion.diversion_path()`, `datum.datum_path()` and `bundle_tables.clim_file()` replace the eight constants;
  `tidal_pass2`, `tidal_triage`, `tidal_words` have `out_dir()`, `tidal_preverify` `candidates_path()` / `out_path()`.
  13 entries leave ALLOWED. `build.py`, `atlas/build.py` and `promote.py` call them (their imported copies were pinned too).
- Two caches kept the FIRST root's rows after the root moved: `gauges.review.load()` and the cut labels in
  `tidal_words`. Both are now kept by the file they read.
- A file missing under the moved root stops the read, naming its key; no fallback to the other tree.
- The stage-key guard saw clim's curated read only because a constant was made at import. It now runs clim's own `main`
  up to the HYDAT arithmetic and pins the one curated file it opens (`test_stage_content_keys.py`).
- Not run in the cloud: the data tests and a binding diff on real data. The Mac runs them before the merge
  ([page](T1600-files/cloud-mac-checks.md)).

Model: Opus for the curated readers that bind (dossier, match, reuse), Sonnet for the rest. Size: M. Owner: no.
