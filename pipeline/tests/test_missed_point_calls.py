"""The failed points of a placed cut (T1710): the build records each with its reason, promote refuses every one the owner
has not accepted in `waters/missed_point_calls.json`, and a row that fits no failed point any more."""
from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from pipeline.atlas import build as AB
from pipeline.atlas import promote as PR
from pipeline.atlas.graph.blk_chains import build_blk_chains
from pipeline.atlas.splits import missed_point_calls as M
from pipeline.atlas.splits import splits as S
from pipeline.common.models import AnchorType, SplitAnchor, SplitDef, SplitPoint
from pipeline.tests import under_test
from pipeline.tests.test_sectionizer import _graph, _mainstem_with_tribs

ROW = {"split_id": "edge", "blk": "GONE", "at_m": 40, "why": S.LINE_NOT_IN_ATLAS, "note": "left out of the map",
       "accepted_by": "owner", "accepted_on": "2027-01-01"}


def _doc(accepted=(), proposed=()):
    return {"_about": "x", "accepted": list(accepted), "proposed": list(proposed)}


def _record(tmp_path, points, placed=True, source="curated"):
    S.write_unplaced([{"split_id": "edge", "anchor_type": "area_boundary", "source": source, "placed": placed,
                       "points": points, "reason": "r"}], tmp_path, log=lambda *_: None)
    (tmp_path / "splits.resolved.json").write_text(json.dumps([{"split_id": "edge"}] if placed else []))


def _refusals(tmp_path, monkeypatch, *rows):
    p = tmp_path / "calls.json"
    p.write_text(json.dumps(_doc(rows)))
    calls = M.load(p)
    monkeypatch.setattr(M, "load", lambda path=None: calls)
    return PR.unplaced_cuts(tmp_path, lambda *_: None)


POINT = {"blk": "GONE", "at_m": 40.3, "why": S.LINE_NOT_IN_ATLAS}


def test_the_build_records_a_cut_that_stands_on_one_line_and_fails_on_another(tmp_path):
    """Through `cut_curated` itself: the record was written before the build's list of placed cuts was filled, so every
    cut with one failed point read as standing nowhere."""
    fids = _mainstem_with_tribs()
    chains = build_blk_chains(fids, {})
    g, _ = _graph()
    for nid in [n for n, x in g.nodes.items() if x.blk == "L"]:             # the atlas left the creek L out
        del g.nodes[nid]
    g.edges[:] = [e for e in g.edges if e.from_node in g.nodes and e.to_node in g.nodes]
    from shapely.geometry import box
    d = SplitDef(id="edge", label="Park boundary", wsc="100",
                 anchor=SplitAnchor(type=AnchorType.area_boundary, area_layer="provincial_parks", area_name="P",
                                    area_name_field="N", wsc_descendants=True))
    mp = pytest.MonkeyPatch()
    mp.setattr(AB, "get_area_polys", lambda *a, **k: {"P": box(-10, 40, 400, 400)})
    try:
        b = SimpleNamespace(args=SimpleNamespace(out=str(tmp_path)), fwa=None, bbox=None, graph=g,
                            geoms={f.fid: f.geometry for f in fids}, chains=chains, fid_index=None, splits=[d],
                            border_cuts={}, tick=lambda *_: None, applied_splits=[], missed_splits=[])
        AB.cut_curated(b)
    finally:
        mp.undo()
    assert sorted(p.blk for p in b.applied_splits) == ["M", "U"] and [p.blk for p in b.missed_splits] == ["L"]
    [row] = S.read_unplaced(tmp_path)
    assert (row["split_id"], row["placed"], row["points"]) == (
        "edge", True, [{"blk": "L", "at_m": 40.0, "why": S.LINE_NOT_IN_ATLAS}])


def test_why_a_point_failed_is_measured_on_the_graph():
    g, _ = _graph()
    assert [S.why_missed(g, SplitPoint("s", blk, m, "", "s", AnchorType.point)) for blk, m in (
        ("NONE", 5.0), ("X", 99_000.0), ("X", 120.0))] == [S.LINE_NOT_IN_ATLAS, S.NO_PIECE_THERE, S.ON_A_PIECE]


def test_promote_refuses_a_failed_point_nobody_accepted(tmp_path, monkeypatch):
    _record(tmp_path, [POINT, {**POINT, "blk": "NEW"}])
    [line] = _refusals(tmp_path, monkeypatch, ROW)
    assert line == "edge [curated/area_boundary]: r; not accepted: blk NEW at 40.3 m (line_not_in_atlas)"


def test_promote_takes_a_placed_cut_whose_failed_points_are_all_accepted(tmp_path, monkeypatch):
    _record(tmp_path, [POINT])
    assert _refusals(tmp_path, monkeypatch, ROW) == []


def test_a_row_of_another_cut_accepts_nothing_here(tmp_path, monkeypatch):
    """Two cuts can fail at one point of one line; and a cut the atlas placed nowhere makes no stale row."""
    _record(tmp_path, [POINT])
    [line] = _refusals(tmp_path, monkeypatch, {**ROW, "split_id": "other"})
    assert "not accepted: blk GONE" in line


def test_a_placed_cut_recorded_without_its_points_stops_promote(tmp_path, monkeypatch):
    _record(tmp_path, [])
    with pytest.raises(SystemExit, match="names no failed point for edge"):
        _refusals(tmp_path, monkeypatch, ROW)


@pytest.mark.parametrize("change", [{"why": S.NO_PIECE_THERE}, {"at_m": 41.5}, {"blk": "OTHER"}])
def test_a_row_for_another_point_or_reason_accepts_nothing_and_is_stale(tmp_path, monkeypatch, change):
    _record(tmp_path, [POINT])
    got = _refusals(tmp_path, monkeypatch, {**ROW, **change})
    assert len(got) == 2 and "not accepted: blk GONE" in got[0] and got[1].startswith("stale row in ")


def test_a_cut_that_stands_nowhere_is_refused_whatever_is_listed(tmp_path, monkeypatch):
    _record(tmp_path, [POINT], placed=False)
    assert _refusals(tmp_path, monkeypatch, ROW) == ["edge [curated/area_boundary]: r"]


def test_a_row_whose_point_no_longer_fails_refuses(tmp_path, monkeypatch):
    _record(tmp_path, [])
    S.write_unplaced([], tmp_path, log=lambda *_: None)
    assert _refusals(tmp_path, monkeypatch, ROW) == [
        "stale row in waters/missed_point_calls.json, edge: blk GONE at 40 m (line_not_in_atlas): that point no longer "
        "fails, or not for that reason"]


def test_a_gauge_with_a_failed_point_is_listed_never_refused(tmp_path, monkeypatch):
    _record(tmp_path, [POINT], source="gauge")
    assert _refusals(tmp_path, monkeypatch) == []


def test_a_proposed_row_accepts_nothing(tmp_path):
    p = tmp_path / "calls.json"
    p.write_text(json.dumps(_doc(proposed=[ROW])))
    assert M.load(p) == []


@pytest.mark.parametrize("row,word", [
    ({**ROW, "why": S.ON_A_PIECE}, "why must be one of"), ({**ROW, "accepted_on": ""}, "needs accepted_by and accepted_on"),
    ({**ROW, "note": ""}, "missing note"), ({**ROW, "at_m": "40"}, "at_m must be a number")])
def test_a_malformed_row_is_a_problem_and_does_not_load(tmp_path, row, word):
    [said] = M.problems(_doc([row]))
    assert word in said
    p = tmp_path / "calls.json"
    p.write_text(json.dumps(_doc([row])))
    with pytest.raises(SystemExit, match="missed_point_calls"):
        M.load(p)


def test_a_row_naming_no_cut_or_a_point_twice_is_a_problem():
    assert M.problems(_doc([ROW]), {"other"}) == ["missed_point_calls.accepted[0]: no cut 'edge' in cuts.json"]
    assert M.problems(_doc([ROW], [ROW])) == ["missed_point_calls.proposed[0]: this point is listed twice"]


def test_the_curated_file_is_well_formed():
    w = under_test.curated().waters
    ids = {s["id"] for b in json.loads(w.cuts.read_text(encoding="utf-8"))["waterbodies"] for s in b["splits"]}
    assert M.problems(json.loads(w.missed_point_calls.read_text(encoding="utf-8")), ids) == []
