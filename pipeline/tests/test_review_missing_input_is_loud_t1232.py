"""(T1232) A MISSING GENERATED REVIEW INPUT IS A 503 THAT NAMES THE FILE AND ITS RE-MAKE COMMAND, never an empty list.

Each site below read the absent file as "nothing" (`{}`, `None`, no pass 2): the screen then showed no badge, no
suggestion, no closure, no tidal evidence, and every mark on the q154 sample counted as an orphan. Per site: the file
omitted raises FileNotFoundError naming it and the command (the handler in `app.py`, T434, makes that a 503); the file
present answers as before; a file that is there and holds no rows is still empty."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

from pipeline.tests.conftest import curated_root, generated_root, no_served_build

BACKEND = Path(__file__).resolve().parents[2] / "tools" / "curation-review" / "backend"
_MODS = ("app", "reuse", "writes", "review", "write_through", "awaiting_water", "preverify", "dfo", "cascade", "inseason", "unreadable")


@pytest.fixture()
def be(tmp_path, monkeypatch):
    no_served_build(monkeypatch, tmp_path)
    curated_root(monkeypatch, tmp_path / "curated")
    generated_root(monkeypatch, tmp_path / "generated")                    # an EMPTY generated tree: every input absent
    monkeypatch.setenv("CURATION_BACKUP_DIR", str(tmp_path / "backups"))
    monkeypatch.syspath_prepend(str(BACKEND))
    for mod in _MODS:
        sys.modules.pop(mod, None)
    yield tmp_path
    for mod in _MODS:
        sys.modules.pop(mod, None)


def _put(path: Path, doc) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc))


# ------------------------------------------------------------------------------------------ awaiting_water
def test_awaiting_water_missing_file_is_said(be):
    import awaiting_water as A
    with pytest.raises(FileNotFoundError, match=r"t89-awaiting-water\.json is missing.*git checkout --"):
        A.flag("any")
    with pytest.raises(FileNotFoundError, match="t89-awaiting-water.json"):
        A.doc_meta()


def test_awaiting_water_present_file_is_unchanged(be):
    import awaiting_water as A
    _put(A.PATH, {"ticket": "T89", "proposals": [{"kind": "awaiting_water", "entry_id": "e1", "rules": 2, "lead": "x"}]})
    assert A.flag("e1") == {"rules": 2, "has_lead": True}
    assert A.flag("nope") is None and A.doc_meta()["ticket"] == "T89"
    _put(A.PATH, {"proposals": []})
    assert A.flag("e1") is None                                            # present with no rows: still empty


def test_awaiting_water_unreadable_file_is_said(be):
    import awaiting_water as A
    A.PATH.parent.mkdir(parents=True, exist_ok=True)
    A.PATH.write_text("{ not json")
    with pytest.raises(ValueError, match="t89-awaiting-water.json cannot be read"):
        A.flag("e1")


# ------------------------------------------------------------------------------------------ preverify
@pytest.mark.parametrize("which,cmd", [("dfo", "pipeline.regs.dfo_salmon.preverify"),
                                       ("tidal", "pipeline.tools.audit.tidal_preverify"),
                                       ("entry", "pipeline.regs.review.split_suggest")])
def test_preverify_missing_file_is_said(be, which, cmd):
    import preverify as P
    with pytest.raises(FileNotFoundError, match=rf"{P.FILES[which].name} is missing.*{cmd}"):
        P._items(which)


def test_preverify_present_file_is_unchanged_and_empty_items_stay_empty(be):
    import preverify as P
    _put(P.FILES["dfo"], {"items": {"L1": {"status": "pre-verified", "why": "w", "method": "m"}}})
    assert P.dfo("L1")["status"] == "pre-verified" and P.dfo("L2") is None
    _put(P.FILES["tidal"], {"items": {}})
    assert P.tidal("t1") is None


# ------------------------------------------------------------------------------------------ dfo
def test_dfo_suggestions_missing_file_is_said(be):
    import dfo
    with pytest.raises(FileNotFoundError, match=r"dfo-suggestions\.json is missing.*pipeline\.regs\.dfo_salmon\.suggest"):
        dfo.suggestion("L1")


def test_dfo_suggestions_present_file_is_unchanged(be):
    import dfo
    _put(dfo.SUGGESTIONS_PATH, {"suggestions": {"L1": {"suggestion": {"op": "x"}}, "L2": {}}})
    assert dfo.suggestion("L1") == {"suggestion": {"op": "x"}}
    assert dfo.suggestion("L2") is None and dfo.suggestion("L3") is None   # a row with nothing / no row: None, as before


def test_dfo_suggestions_unreadable_file_is_said(be):
    import dfo
    dfo.SUGGESTIONS_PATH.parent.mkdir(parents=True, exist_ok=True)
    dfo.SUGGESTIONS_PATH.write_text("{ not json")
    with pytest.raises(ValueError, match="dfo-suggestions.json cannot be read"):
        dfo.suggestion("L1")


def test_dfo_closure_entries_missing_file_is_said(be):
    import dfo
    with pytest.raises(FileNotFoundError, match=r"dfo_closure_entries\.json is missing.*pipeline\.regs\.dfo_salmon\.closures"):
        dfo.closure_view("L1")


def test_dfo_closure_entries_present_file_without_the_row_is_none(be):
    import dfo
    _put(dfo._closures_path(), {"entries": {}})
    assert dfo.closure_view("L1") is None


# ------------------------------------------------------------------------------------------ cascade
def test_cascade_missing_geopackage_is_said(be, monkeypatch):
    import reuse
    import cascade
    monkeypatch.setattr(reuse, "SOURCE", reuse.SOURCE.under(be / "nowhere"))
    with pytest.raises(FileNotFoundError, match=r"fwa/fwa\.gpkg is missing; fetch it: .*--layers lakes"):
        cascade._lake_polys({"1"})


# ------------------------------------------------------------------------------------------ tidal pass 2
def _tidal(tmp_path):
    from pipeline.regs.review import tidal as T
    cand = T.path()
    _put(cand, {"coverage": {}, "candidates": [{"id": "tidal:1"}]})
    return T, cand


def test_tidal_missing_pass2_file_is_said(be):
    T, cand = _tidal(be)
    T._load.cache_clear()
    assert not T.pass2_path().exists()
    with pytest.raises(FileNotFoundError, match=r"proposals\.json is missing.*tidal_pass2"):
        T.load(cand)


def test_tidal_present_pass2_file_merges_as_before(be, monkeypatch):
    T, cand = _tidal(be)
    seen = []
    monkeypatch.setattr(T, "merge_pass2", lambda by_id, order, doc2: seen.append(doc2) or (by_id, order))
    monkeypatch.setattr(T, "apply_default", lambda by_id, doc2: by_id)
    _put(T.pass2_path(), {"counts": {"n": 1}})
    T._load.cache_clear()
    got = T.load(cand)
    assert seen == [{"counts": {"n": 1}}] and got["coverage"]["pass2"] == {"n": 1} and "tidal:1" in got["by_id"]


# ------------------------------------------------------------------------------------------ q154 + marks health
def test_q154_missing_sample_is_said_and_present_is_unchanged(be):
    from pipeline.regs.review import q154 as Q
    Q._load.cache_clear()
    with pytest.raises(FileNotFoundError, match=r"sample\.json is missing.*git checkout --"):
        Q.pond("lake:1")
    _put(Q._path(), {"cutoff": {"max_ha": 1.0}, "rows": []})              # present with no rows: still empty
    Q._load.cache_clear()
    assert Q.pond("lake:1") is None and Q.load()["rows"] == []


def _q154_mark(pid="lake:1"):
    from pipeline.regs.review import marks as M
    return M.Mark.model_validate({
        "scope": "q154", "target": pid, "verdict": "verified", "call": "pool", "answers": {"P": "y"},
        "reviewer": "dawson", "date": "2026-11-01", "pdf_sha256": "0" * 64,
        "prints": {"text": None, "records": [{"key": f"q154:{pid}", "meaning": "m", "binding": "b"}]}})


def test_marks_health_says_input_missing_not_orphaned(be):
    from pipeline.regs.review import marks as M
    from pipeline.regs.review import q154 as Q
    Q._load.cache_clear()
    h = M.health([_q154_mark("lake:1"), _q154_mark("lake:2")], entries={}, ctx=None)
    assert h["n_orphans"] == 0 and h["n_input_missing"] == 2 and h["orphans"] == []
    assert h["scopes"]["q154"] == {"held": 0, "landed": 0, "stale": 0, "orphan": 0, "input_missing": 2}
    assert all("sample.json is missing" in r["error"] for r in h["input_missing"])


def test_marks_health_orphan_still_means_the_row_is_gone(be):
    from pipeline.regs.review import marks as M
    from pipeline.regs.review import q154 as Q
    _put(Q._path(), {"cutoff": {}, "rows": []})                            # the file is there, the pond is not
    Q._load.cache_clear()
    h = M.health([_q154_mark("lake:1")], entries={}, ctx=None)
    assert h["n_orphans"] == 1 and h["n_input_missing"] == 0 and h["input_missing"] == []


# ------------------------------------------------------------------------------------------ through the app
def test_the_app_answers_503_naming_file_and_command(be):
    import app as app_mod
    import preverify
    from fastapi.testclient import TestClient

    @app_mod.app.get("/api/_t1232_preverify")
    def _probe():
        return preverify._items("dfo")
    r = TestClient(app_mod.app, raise_server_exceptions=False).get("/api/_t1232_preverify")
    assert r.status_code == 503
    assert "dfo-preverify.json is missing" in r.json()["detail"] and "dfo_salmon.preverify" in r.json()["detail"]


# ------------------------------------------------------------------------------------------ T1232 follow-ups
def test_cascade_with_no_lake_does_not_ask_for_the_geopackage(be, monkeypatch):
    """(a) nothing to look up -> {}, whether or not the FWA geopackage is on this machine."""
    import reuse
    import cascade
    monkeypatch.setattr(reuse, "SOURCE", reuse.SOURCE.under(be / "nowhere"))
    assert cascade._lake_polys(set()) == {}


def test_a_file_that_is_not_json_is_a_503_naming_it_not_a_500(be):
    """(b) awaiting-water, pre-verify and DFO suggestions: the named-file answer a missing file gets."""
    import app as app_mod
    import awaiting_water
    import dfo
    import preverify
    from fastapi.testclient import TestClient
    for path in (awaiting_water.PATH, preverify.FILES["dfo"], dfo.SUGGESTIONS_PATH):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("{ not json")

    @app_mod.app.get("/api/_t1232_a")
    def _a():
        return awaiting_water._doc()

    @app_mod.app.get("/api/_t1232_p")
    def _p():
        return preverify._items("dfo")

    @app_mod.app.get("/api/_t1232_d")
    def _d():
        return dfo.suggestion("L1")
    client = TestClient(app_mod.app, raise_server_exceptions=False)
    for url, name in (("/api/_t1232_a", "t89-awaiting-water.json"), ("/api/_t1232_p", "dfo-preverify.json"),
                      ("/api/_t1232_d", "dfo-suggestions.json")):
        r = client.get(url)
        assert r.status_code == 503 and f"{name} cannot be read" in r.json()["detail"] and "Re-make it" in r.json()["detail"], url


def test_dfo_closed_area_geometry_missing_is_said_not_skipped(be):
    """(c) a closure entry present, its placements file absent: the 503 that names the file and the command."""
    import dfo
    _put(dfo._closures_path(), {"entries": {"L1#closed": {"pieces": []}}})
    with pytest.raises(FileNotFoundError, match=r"dfo_closed_area_geometry\.json is missing.*git checkout"):
        dfo.closure_view("L1")
