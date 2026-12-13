# T1546 — A default bundle build wrote the B.C. outline into data/source

Status: IN REVIEW — fix built and tested; left: merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1546 | A default bundle build wrote `bc_boundary.geojson` (and its exact cache) into `data/source/`; the promote then counted the untracked file as moved | IN REVIEW | — | merge |

Source: v0.12.0-rc.2 promote (2026-12-12). `tests_still_good` refused because `data/source/bc_boundary.geojson` was
untracked. The owner deleted it ("it is not needed"); the release's follows wrote it again (13:53). Owner asked
(2026-12-13 handover): find the writer and stop it; do not hide the file with `.gitignore` or `.git/info/exclude`.

## Cause
`pipeline/deliver/bundle/build.py` `build()` takes `data_dir` = the configured source root (`Path(SOURCE)`, i.e.
`data/source`) when none is given, and makes `tree = SOURCE.under(data_dir)`. A tree made by `under()` is a scratch
tree: its `outline_dir` is its own root (T1382). So `drawing_copy(tree)` looked for `data/source/bc_boundary.geojson`,
did not find it, and wrote it there (and `load_outline` wrote `bc_boundary.exact.wkb` / `.json` beside it; those are
git-ignored, so only the GeoJSON showed). The real copy is in `data/generated/outline/`.

## Fix
`_SourceTree.under(root)` (`pipeline/common/curated.py`) returns `SOURCE` itself when `root` is the configured source
root: its outline files resolve to `data/generated/outline/`. That covers every caller that passes the root (bundle
build, release manifest, `--source` flags), not only the bundle. The comparison reads the root untraced, so no stage key
changes for scratch trees. Test: `test_bc_boundary.py::test_the_configured_source_root_keeps_its_outline_in_the_built_folder`.

`tests_still_good` counting an untracked file as moved is left as it is: a stray file can be read by the tests, so a
pass cannot stand for it. With the writer fixed, nothing appears there.

Cleanup: the old git-ignored `data/source/bc_boundary.exact.wkb` / `.json` (2026-12-09) in the main checkout are
leftovers of the same bug and are moved to the Trash.
