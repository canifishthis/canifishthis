"""T1807 (owner 2026-12-24): "we need to correct the creek the proper way so the graph builds nice for tributaries and the
format works properly with the fwa." `waters/fwa_corrections.json` puts a wrongly drawn creek right on the stream rows
before the graph is built (`graph.fwa_corrections`). No built data: the Province's own rows of Weaver Creek (a saved
answer of its map service) and a small made-up river."""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest
from shapely.geometry import LineString, Point

from pipeline.atlas.graph import cutting
from pipeline.atlas.graph import fwa_corrections as F
from pipeline.atlas.graph.blk_chains import FidRow, build_blk_chains
from pipeline.atlas.graph.graph import ancestors, build_section_geometries, build_stream_graph
from pipeline.atlas.splits.anchors import resolve_split_defs
from pipeline.atlas.splits.splits import load_split_defs
from pipeline.atlas.water_facts.barriers import model_on_atlas
from pipeline.atlas.water_facts.streams import main_stem
from pipeline.atlas.water_facts.streams_lines import Line, corrected
from pipeline.common.utils.wsc import trim_wsc
from pipeline.tests import under_test

ROWS = Path(__file__).parent / "fixtures" / "weaver_creek_t1807" / "rows.json"
WEAVER, SAKWI, EAST, SIDE, HIGH = "356303490", "356357734", "356328559", "356150807", "356012311"
POND, LAKE = "329178388", "329177889"
CUT = "weaver_lake_and_weaver_creek__sakwi_creek_into_weaver_creek"


def _row(fid, blk, wsc, xy, m0, *, wbk="", name="", gnis="", order=1, mag=1):
    g = LineString(xy)
    dn, up = cutting.blk_endpoints(g)
    return FidRow(fid=str(fid), blk=str(blk), wsc=wsc, edge_type="1000", wbk=str(wbk), gnis_id=gnis, gnis_name=name,
                  stream_order=order, stream_magnitude=mag, down_m=float(m0), up_m=float(m0) + g.length, geometry=g,
                  down_node=dn, up_node=up, watershed_key=str(blk), left_right="LEFT")


def _province() -> list:
    out = []
    for r in json.loads(ROWS.read_text(encoding="utf-8"))["rows"]:
        x = _row(r["LINEAR_FEATURE_ID"], r["BLUE_LINE_KEY"], trim_wsc(r["FWA_WATERSHED_CODE"]), [c[:2] for c in r["xyz"]],
                 r["DOWNSTREAM_ROUTE_MEASURE"], wbk=r["WATERBODY_KEY"] or "", name=r["GNIS_NAME"] or "",
                 gnis=str(r["GNIS_ID"] or ""), order=r["STREAM_ORDER"], mag=r["STREAM_MAGNITUDE"])
        x.up_m = r["DOWNSTREAM_ROUTE_MEASURE"] + r["LENGTH_METRE"]
        out.append(x)
    return out


def _entries() -> list:
    return F.load(under_test.curated().waters.fwa_corrections)


def _line(rows, blk):
    return sorted((r for r in rows if r.blk == blk), key=lambda r: r.down_m)


def _graph(rows):
    kinds = {POND: "lake", LAKE: "lake"}
    chains = build_blk_chains(rows, kinds)
    return chains, build_stream_graph(chains, rows, kinds), build_section_geometries(chains, rows, kinds)


def _lines_into(graph, blk) -> set:
    """The other blue lines that join a piece of `blk` directly."""
    return {graph.nodes[e.from_node].blk for e in graph.edges if graph.nodes[e.to_node].blk == blk} - {blk, ""}


def test_weaver_creek_takes_its_real_way_and_sakwi_creek_ends_lower():
    rows = F.apply(_province(), _entries())
    weaver, sakwi = _line(rows, WEAVER), _line(rows, SAKWI)
    for line in (weaver, sakwi, _line(rows, EAST)):               # whole, from 0, every measure a distance from the mouth
        assert line[0].down_m == 0
        assert all(a.up_node == b.down_node and abs(a.up_m - b.down_m) < 0.5 for a, b in zip(line, line[1:]))
        assert all(abs(r.geometry.length - (r.up_m - r.down_m)) < 0.6 for r in line)
    assert round(weaver[-1].up_m - 7053.57) == 84                 # the real way is 84 m longer
    assert {r.gnis_name for r in weaver if r.up_m < 5000} == {"Weaver Creek"}
    assert (sakwi[0].gnis_name, sakwi[0].gnis_id) == ("Sakwi Creek", "20502")
    assert {r.watershed_key for r in weaver} == {WEAVER} and {r.watershed_key for r in sakwi} == {SAKWI}
    assert sakwi[0].down_node == next(r for r in weaver if abs(r.down_m - 2212.53) < 0.1).down_node
    bridge_no_3 = Point(1299956.8, 487830.1)                      # -121.8746, 49.32813
    assert min(r.geometry.distance(bridge_no_3) for r in weaver) < 8
    assert min(r.geometry.distance(bridge_no_3) for r in _line(_province(), WEAVER)) > 150


def test_the_graph_has_every_side_creek_on_the_water_it_really_joins():
    _, before, _ = _graph(_province())
    assert _lines_into(before, WEAVER) == {SAKWI, EAST, SIDE, HIGH} and _lines_into(before, SAKWI) == set()
    rows = F.apply(_province(), _entries())
    chains, graph, geoms = _graph(rows)
    assert _lines_into(graph, WEAVER) == {SAKWI, EAST, HIGH} and _lines_into(graph, SAKWI) == {SIDE}
    below = next(n for n in graph.nodes if n == f"{WEAVER}:0")
    up = {graph.nodes[n].blk or n for n in ancestors(graph, below)}
    assert up == {WEAVER, SAKWI, EAST, SIDE, HIGH, f"lake:{POND}", f"lake:{LAKE}"}       # one creek, nothing cut off
    assert not any(n in ancestors(graph, n) for n in graph.nodes)                        # and no loop
    for nid, n in graph.nodes.items():                            # the drawn line of a piece is as long as its measures
        if n.blk in (WEAVER, SAKWI, EAST):
            assert abs(geoms[nid].length - n.length_m) < 1, nid


def test_the_closure_ends_where_sakwi_creek_really_comes_in():
    """The curated cut is anchored on Sakwi Creek's mouth, so it follows the corrected creek by itself."""
    cut = [s for s in load_split_defs(under_test.curated().waters.cuts) if s.id == CUT]
    old, = resolve_split_defs(cut, _graph(_province())[0])
    new, = resolve_split_defs(cut, _graph(F.apply(_province(), _entries()))[0])
    assert (old.blk, round(old.route_measure)) == (WEAVER, 2659)
    assert (new.blk, round(new.route_measure)) == (WEAVER, 2213)


def test_the_governments_numbering_is_kept_for_what_reads_its_rows():
    es = _entries()
    spans = lambda blk, a, b: [(g, round(x), y if y is None else round(y)) for g, x, y in F.government_spans(blk, a, b, es)]
    assert spans(int(WEAVER), 0, None) == [(int(WEAVER), 0, 2213), (int(EAST), 0, 188), (int(WEAVER), 2971, None)]
    assert spans(int(WEAVER), 2500, 3000) == []                   # the drawn stretch: no government row
    assert spans(int(SAKWI), 0, 1000) == [(int(WEAVER), 2213, 2659), (int(SAKWI), 0, 554)]
    assert spans(int(EAST), 0, None) == [(int(EAST), 188, None)]
    assert spans(1, 5, 9) == [(1, 5, 9)]                          # any other line as it is


def _segments() -> dict:
    out: dict = {}
    for r in json.loads(ROWS.read_text(encoding="utf-8"))["rows"]:
        b = int(r["BLUE_LINE_KEY"])
        out.setdefault(b, []).append(Line(b, int(r["LINEAR_FEATURE_ID"]), r["DOWNSTREAM_ROUTE_MEASURE"], r["LENGTH_METRE"],
                                          int(r["EDGE_TYPE"]), r["STREAM_ORDER"], r["STREAM_MAGNITUDE"], None,
                                          int(r["WATERSHED_KEY"]) if r.get("WATERSHED_KEY") else b, r["xyz"][0][2], r["xyz"][-1][2]))
    return {b: sorted(v, key=lambda s: s.drm) for b, v in out.items()}


def test_the_water_facts_measure_along_the_corrected_creek():
    """Sakwi Creek read 0.4 km long and a "small river": its lower end still had Weaver Creek's line and count of creeks."""
    got = corrected(_segments())
    sakwi, weaver = got[int(SAKWI)], got[int(WEAVER)]
    assert [(round(s.drm), s.order, s.magnitude) for s in sakwi[:2]] == [(0, 4, 53), (47, 4, 53)]
    assert round(sakwi[-1].end) == 10096 and round(weaver[-1].end) == 7137
    for segs in (sakwi, weaver, got[int(EAST)]):                  # no gap, no overlap, each on its own primary flow
        assert all(abs(a.end - b.drm) <= 0.6 for a, b in zip(segs, segs[1:])) and round(segs[0].drm) == 0
        assert {s.watershed_key == s.blk for s in segs} == {True}
    assert [round(s.length) for s in weaver if s.lfid is None] == [654]
    assert main_stem({int(SAKWI): [(0.0, None)]}, got) == int(SAKWI)
    zs = [z for s in sakwi for z in (s.z0, s.z1)]
    assert zs == sorted(zs)                                       # a cut row's heights are shared out along it


def test_a_place_on_the_governments_line_is_measured_on_the_corrected_one():
    es = _entries()
    at = lambda blk, m: (lambda b, x: (b, round(x)))(*F.corrected_place(int(blk), m, es))
    assert [at(WEAVER, 100), at(WEAVER, 2300), at(WEAVER, 3000), at(EAST, 100), at(EAST, 300), at(SAKWI, 0)] == [
        (int(WEAVER), 100), (int(SAKWI), 87), (int(WEAVER), 3084), (int(WEAVER), 2313), (int(EAST), 112), (int(SAKWI), 446)]
    assert F.corrected_place(1, 5.0, es) == (1, 5.0)
    with pytest.raises(ValueError, match="2800.0 m on blue line 356303490 is on a stretch that was taken off"):
        F.corrected_place(int(WEAVER), 2800.0, es)
    assert model_on_atlas({int(SAKWI): [(0.0, 100.0, "OBSERVED", None)]}) == {int(SAKWI): [(446.46, 546.46, "OBSERVED", None)]}


def test_the_rows_must_be_the_ones_it_was_written_against():
    rows = _province()
    rows[5].down_m += 3
    with pytest.raises(ValueError, match="rows of blue line 356303490 are not the ones it was written against"):
        F.apply(rows, _entries())
    with pytest.raises(ValueError, match="rows of blue line 356328559 are not the ones it was written against: 0 rows"):
        F.apply([r for r in _province() if r.blk != EAST], _entries())


def test_a_creek_that_would_lose_its_river_stops_the_build():
    e = copy.deepcopy(_entries())
    e[0]["codes"][SIDE] = next(r.wsc for r in _province() if r.blk == SIDE)       # its old code, under Weaver Creek's
    with pytest.raises(ValueError, match=f"blue line {SIDE} .* joins {SAKWI} .*its code must go under that water's"):
        F.apply(_province(), e)
    extra = next(r for r in _province() if r.down_m > 2737 and r.blk == WEAVER)   # a creek on the piece taken off
    x, y = cutting.line_coords_2d(extra.geometry)[0]
    rows = [*_province(), _row("t", "7", extra.wsc + "-500000", [(x, y), (x, y + 50)], 0)]
    with pytest.raises(ValueError, match="blue line 7 joins nothing any more"):
        F.apply(rows, _entries())


@pytest.mark.parametrize("edit,says", [
    (lambda e: e.pop("against"), "keys missing"),
    (lambda e: e.update(words=""), "`words` is empty"),
    (lambda e: e["removed"][0].update(words=""), "a removed stretch needs the owner's `words`"),
    (lambda e: e["removed"].clear(), "but the stretch before ends at"),
    (lambda e: e["lines"][WEAVER][1].pop("order"), "states `order` and `magnitude`"),
    (lambda e: e["lines"][WEAVER][2]["at"].__setitem__(0, 2500), "does not follow"),
    (lambda e: e["rows"].pop(SIDE), "every blue line touched is rebuilt and pinned"),
])
def test_the_file_is_refused_by_name(tmp_path, edit, says):
    d = json.loads(Path(under_test.curated().waters.fwa_corrections).read_text(encoding="utf-8"))
    edit(d["corrections"][0])
    p = tmp_path / "fwa_corrections.json"
    p.write_text(json.dumps(d), encoding="utf-8")
    with pytest.raises(ValueError, match=says):
        F.load(p)
