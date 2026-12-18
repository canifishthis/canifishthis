"""T1455: a data path follows the curated or generated root at CALL time, never the root active at first import.

A module constant `X = CURATED.…` / `X = GENERATED.…` is fixed when its module is first imported. In one process with
one root nothing changes; where the root moves (the review app's T422 sandbox, a test's `curated_root` /
`generated_root`) the module reads the other tree, a mix the sandbox promises never to make (T1454: two DFO test files
failed when run together). This scanner fails on a NEW such constant; the ones not moved yet are listed below, each
with its reason, and the list only shrinks: an entry that is gone from the code fails too, so it is struck.
"""
from __future__ import annotations

import ast
from pathlib import Path

from pipeline.tests.conftest import curated_root

REPO = Path(__file__).resolve().parents[2]
#: the trees scanned: the pipeline and the review app's backend (tests are not scanned: they sandbox the tree)
SCANNED = ("pipeline", "tools/curation-review/backend")

_CUR = "curated, not moved yet (T1455): fixed to the curated root at first import; a call-time read is the fix"
_GEN = "generated, not moved yet (T1455): matters only under GENERATED_ROOT; a call-time read is the fix"

#: (file, name) -> why it is still a module constant. Strike an entry when its constant moves to call time.
ALLOWED = {
    ("pipeline/atlas/build.py", "_ADDED_STREAMS_JSON"): _CUR,
    ("pipeline/atlas/build.py", "_ADDED_LAKES_GEOJSON"): _CUR,
    ("pipeline/atlas/build.py", "_DEFAULT_SPLITS"): _CUR,
    ("pipeline/atlas/waters/added_lakes/ingest.py", "GEOJSON"): _CUR,
    ("pipeline/build.py", "MANIFEST"): _GEN,
    ("pipeline/deliver/bundle/__main__.py", "_canonical"): _GEN,
    ("pipeline/deliver/bundle/__main__.py", "(_ok, _msg)"): _GEN,
    ("pipeline/deliver/bundle/read/records.py", "BUNDLE"): _GEN,
    ("pipeline/deliver/export/contract.py", "BUNDLE"): _GEN,
    ("pipeline/deliver/export/contract.py", "OUT"): _GEN,
    ("pipeline/deliver/method.py", "DEFAULT_OUT"): _GEN,
    ("pipeline/deliver/status_index.py", "DEFAULT_OUT"): _GEN,
    ("pipeline/deliver/tiles/__main__.py", "_check_vintage()=bundle"): _GEN,
    ("pipeline/deliver/store/__init__.py", "DEBUG_OUT"): _GEN,
    ("pipeline/gauges/consume/bundle_tables.py", "CLIM_PATH"): _GEN,
    ("pipeline/gauges/consume/diversion.py", "DIVERSION_FILE"): _CUR,
    ("pipeline/gauges/consume/tidal.py", "TIDAL_FILE"): _CUR,
    ("pipeline/gauges/consume/tidal.py", "BACKWATER_FILE"): _CUR,
    ("pipeline/gauges/feed/datum.py", "DATUM_FILE"): _CUR,
    ("pipeline/gauges/matches.py", "MATCH_FILE"): _CUR,
    ("pipeline/gauges/matches.py", "PROMOTE_FILES"): _GEN,
    ("pipeline/gauges/review.py", "REVIEW_FILE"): _CUR,
    ("pipeline/regs/dfo_salmon/dossier.py", "DEFAULT_REGISTRY"): _GEN,
    ("pipeline/regs/dfo_salmon/dossier.py", "ITEM_POINTS"): _GEN,
    ("pipeline/regs/dfo_salmon/edge_gaps.py", "OUT"): _GEN,
    ("pipeline/regs/dfo_salmon/entries.py", "ENTRIES_DIR"): _CUR,
    ("pipeline/regs/dfo_salmon/feed.py", "RULES_DIR"): _GEN,
    ("pipeline/regs/dfo_salmon/feed.py", "FEED_DIR"): _GEN,
    ("pipeline/regs/dfo_salmon/live.py", "OUT_DIR"): _GEN,
    ("pipeline/regs/dfo_salmon/match.py", "REGISTRY"): _GEN,
    ("pipeline/regs/dfo_salmon/match.py", "SPLITS"): _CUR,
    ("pipeline/regs/dfo_salmon/preverify.py", "SUGG"): _GEN,
    ("pipeline/regs/dfo_salmon/preverify.py", "OUT"): _GEN,
    ("pipeline/regs/dfo_salmon/preverify.py", "TIDAL"): _GEN,
    ("pipeline/regs/dfo_salmon/suggest.py", "HUNT_PATH"): _GEN,
    ("pipeline/regs/dfo_salmon/suggest.py", "OUT_DIR"): _GEN,
    ("pipeline/regs/dfo_salmon/wording.py", "REGISTRY"): _CUR,
    ("pipeline/regs/review/slough.py", "PAGE_MARKS"): _CUR,
    ("pipeline/regs/review/split_suggest.py", "OUT"): _GEN,
    ("pipeline/regs/review/split_suggest.py", "DFO"): _GEN,
    ("pipeline/regs/review/split_suggest.py", "TIDAL"): _GEN,
    ("pipeline/release.py", "HOME"): _GEN,
    ("pipeline/release.py", "STAGE7_INPUTS"): _GEN,
    ("pipeline/release.py", "BUILT_FOR_STAGE7"): _GEN,
    ("pipeline/runtiming/feed/release.py", "POLYGONS"): _GEN,
    ("pipeline/tools/audit/check_curated.py", "ARTIFACTS"): _GEN,
    ("pipeline/tools/audit/tidal_pass2.py", "OUT"): _GEN,
    ("pipeline/tools/audit/tidal_preverify.py", "CANDIDATES"): _GEN,
    ("pipeline/tools/audit/tidal_preverify.py", "OUT"): _GEN,
    ("pipeline/tools/audit/tidal_triage.py", "OUT"): _GEN,
    ("pipeline/tools/audit/tidal_words.py", "OUT"): _GEN,
    ("tools/curation-review/backend/awaiting_water.py", "PATH"): _GEN,
    ("tools/curation-review/backend/dfo.py", "SUGGESTIONS_PATH"): _GEN,
    ("tools/curation-review/backend/preverify.py", "_PLAN"): _GEN,
    ("tools/curation-review/backend/reuse.py", "_BUILD"): _GEN,
    ("tools/curation-review/backend/reuse.py", "REACH_DIR"): _GEN,
    ("tools/curation-review/backend/reuse.py", "TILES_DIR"): _GEN,
    ("tools/curation-review/backend/writes.py", "BACKUP_ROOT"): _GEN,
}


def _rooted(node: ast.AST) -> bool:
    """True when the expression reads an attribute chain that starts at the name `CURATED` or `GENERATED`."""
    for x in ast.walk(node):
        if isinstance(x, ast.Attribute):
            base = x
            while isinstance(base, ast.Attribute):
                base = base.value
            if isinstance(base, ast.Name) and base.id in ("CURATED", "GENERATED"):
                return True
    return False


def pinned_at_import(src: str) -> list[str]:
    """The module-scope names assigned from a `CURATED.…` / `GENERATED.…` path in this source, and the defaults of its
    functions and its classes' methods that are (a default is evaluated at import too): `name()=param`."""
    out = []
    tree = ast.parse(src)
    defs = [s for s in tree.body if isinstance(s, (ast.FunctionDef, ast.AsyncFunctionDef))]
    defs += [m for c in tree.body if isinstance(c, ast.ClassDef)
             for m in c.body if isinstance(m, (ast.FunctionDef, ast.AsyncFunctionDef))]
    for s in tree.body:
        if isinstance(s, (ast.Assign, ast.AnnAssign)) and s.value is not None and _rooted(s.value):
            targets = s.targets if isinstance(s, ast.Assign) else [s.target]
            out.append(",".join(ast.unparse(t) for t in targets))
    for f in defs:
        a = f.args
        pos = a.posonlyargs + a.args
        pairs = list(zip(pos[len(pos) - len(a.defaults):], a.defaults)) + list(zip(a.kwonlyargs, a.kw_defaults))
        out += [f"{f.name}()={arg.arg}" for arg, d in pairs if d is not None and _rooted(d)]
    return out


def _found() -> set[tuple[str, str]]:
    got = set()
    for top in SCANNED:
        for py in sorted((REPO / top).rglob("*.py")):
            rel = py.relative_to(REPO).as_posix()
            if "/tests/" in f"/{rel}":
                continue
            got |= {(rel, n) for n in pinned_at_import(py.read_text(encoding="utf-8"))}
    return got


def test_no_new_data_path_is_fixed_at_import():
    new = sorted(_found() - set(ALLOWED))
    assert new == [], ("a module constant or a function default fixes a data path at first import (T1455): read it "
                       f"inside the function instead: {new}")


def test_the_allowance_list_only_shrinks():
    gone = sorted(set(ALLOWED) - _found())
    assert gone == [], f"these are no longer module constants: strike them from ALLOWED: {gone}"


def test_the_scanner_sees_a_constant_and_not_a_function():
    """MUTATION: the shape T1454 and T1455 fixed is seen; the call-time shape that replaced it is not."""
    assert pinned_at_import("MARKS_PATH = CURATED.review.marks\n") == ["MARKS_PATH"]
    assert pinned_at_import("OUT = GENERATED.build() / 'x.json'\n") == ["OUT"]
    assert pinned_at_import("A, B = CURATED.waters.cuts, 1\n") == ["(A, B)"]
    assert pinned_at_import("def marks_path():\n    return CURATED.review.marks\n") == []
    assert pinned_at_import("X = other.CURATED_ROOT\n") == []
    assert pinned_at_import("def f(b=GENERATED.bundle / 'x', *, c=CURATED.waters.cuts):\n    pass\n") == ["f()=b", "f()=c"]
    assert pinned_at_import("class K:\n    def m(self, p=CURATED.review.marks):\n        pass\n") == ["m()=p"]
    assert pinned_at_import("def f(b=None):\n    b = b or CURATED.waters.cuts\n") == []


def test_the_review_app_paths_follow_a_root_that_moves_after_import(tmp_path, monkeypatch):
    """The review app's moved readers (`reuse`, `evidence`) and the DFO dossier read the root active at the call."""
    import sys
    from pipeline.common.curated import CURATED
    from pipeline.regs.dfo_salmon import dossier

    monkeypatch.syspath_prepend(str(REPO / "tools/curation-review/backend"))
    fresh = [m for m in ("evidence", "reuse") if m not in sys.modules]
    try:
        import evidence
        import reuse

        readers = {"reuse.marks_path": reuse.marks_path, "reuse.entries_dir": reuse.entries_dir,
                   "reuse.splits_path": reuse.splits_path, "reuse.overrides_path": reuse.overrides_path,
                   "evidence.row_boxes_path": evidence.row_boxes_path,
                   "evidence.raw_data_path": evidence.raw_data_path,
                   "dossier.entries_dir": dossier.entries_dir, "dossier.splits_path": dossier.splits_path,
                   "dossier.overrides_path": dossier.overrides_path}
        before = {k: f() for k, f in readers.items()}
        root = curated_root(monkeypatch, tmp_path / "curated").resolve()
        after = {k: f() for k, f in readers.items()}
        assert {k: str(v) for k, v in after.items() if not Path(v).resolve().is_relative_to(root)} == {}
        assert {k for k in readers if before[k] == after[k]} == set()
        assert after["reuse.marks_path"] == CURATED.review.marks
    finally:
        for m in fresh:                        # the review-app tests import these afresh per sandbox: leave none behind
            sys.modules.pop(m, None)
