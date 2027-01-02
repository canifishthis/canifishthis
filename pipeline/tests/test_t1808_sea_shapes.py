"""(T1808, owner 2026-12-24 on a bay of False Creek that the app called an "Unnamed lake": "Just remove it ??") THE SEA
DRAWN AS A LAKE. `waters/sea_shapes.json` lists the lake polygons of the Freshwater Atlas that are surely the sea; the
atlas marks them tidal (`splits.sea_shapes`), so no rule binds there and they are no lake on the map. A small invented
atlas, and the real list."""
from __future__ import annotations

import json
import pickle
import shutil
from dataclasses import replace
from pathlib import Path

import orjson
import pytest
from shapely.geometry import LineString, box

from pipeline.atlas.reach import outside as O
from pipeline.atlas.reach.build import build_reach
from pipeline.atlas.reach.models import Outcome, Reason
from pipeline.atlas.splits import coast as C
from pipeline.atlas.splits import sea_shapes as S
from pipeline.atlas.waters import not_water as W
from pipeline.common.models import NodeKind, StreamGraph, StreamNode
from pipeline.common.models.registry import RegistryItem
from pipeline.tests import under_test

ROW = {"wbk": "2", "place": "a bay", "at": [49.0, -123.0], "area_ha": 1.0, "why": "it is open to the sea",
       "evidence": ["seen from the air"], "owner": "yes", "decided": "2026-12-24", "ticket": "T1808"}


def _file(tmp_path, *rows, fmt="sea_shapes/1"):
    p = tmp_path / "sea.json"
    p.write_text(json.dumps({"format": fmt, "shapes": list(rows)}))
    return p


def _g():
    """Lake 1 (fresh), lake 2 (the sea) with its outlet line 77, and a creek of its own."""
    g = StreamGraph()
    for n in (StreamNode(node_id="lake:1", kind=NodeKind.lake, wbk="1", mus=("2-8",)),
              StreamNode(node_id="lake:2", kind=NodeKind.lake, wbk="2", mus=("2-8",)),
              StreamNode(node_id="77:0", kind=NodeKind.stream, blk="77", down_m=0, up_m=26, length_m=26, mus=("2-8",)),
              StreamNode(node_id="88:0", kind=NodeKind.stream, blk="88", down_m=0, up_m=500, length_m=500,
                         mus=("2-8",))):
        g.nodes[n.node_id] = n
    return g


def _item(iid, secs, kind):
    return RegistryItem(id=iid, name=iid, kind=kind, section_ids=tuple(secs))


REGION = "area:region:2"


def _reg():
    return {REGION: _item(REGION, ["lake:1", "lake:2", "77:0", "88:0"], "area")}


def test_a_sea_shape_and_the_line_it_names_are_tidal_and_nothing_else(tmp_path):
    got = S.owners(_g(), _reg(), S.load(_file(tmp_path, {**ROW, "lines": ["77", "99"]})))
    assert got == {"lake:2": "sea:2", "77:0": "sea:2"}            # line 99 was pruned from the graph: no error
    assert O.is_cut_owner("sea:2") and not O.is_crossing_owner("sea:2")      # off the map, like a piece below a cut


def test_no_rule_binds_on_it(tmp_path):
    g, reg = _g(), _reg()
    own = S.owners(g, reg, S.load(_file(tmp_path, {**ROW, "lines": ["77"]})))
    tidal = O.tidal_water([], reg, g, record=own)
    zone = {"rule_id": "r1", "type": "closure", "extents": [{"op": "within", "area_id": REGION}]}
    entry = {"entry_id": "z2:x", "matched": [], "rules": [zone]}
    b, _ = build_reach(entry, zone, reg, g, tidal=tidal)
    assert b.outcome is Outcome.bound and set(b.sections) == {"lake:1", "88:0"}
    assert set(build_reach(entry, zone, reg, g)[0].sections) == {"lake:1", "lake:2", "77:0", "88:0"}   # not listed: it binds
    here = {**zone, "extents": [{"op": "within", "area_id": "area:bay"}]}
    b, _ = build_reach({**entry, "rules": [here]}, here, dict(reg, **{"area:bay": _item("area:bay", ["lake:2"], "area")}), g,
                       tidal=tidal)
    assert b.outcome is Outcome.unresolved and b.reason is Reason.tidal


def test_the_map_draws_it_as_tidal_water_whole_and_once(tmp_path):
    from pipeline.deliver.tiles.export import export_streams, export_waterbodies
    from pipeline.deliver.tiles.tidal import area_features, tidal_pieces
    g = _g()
    own = S.owners(g, _reg(), S.load(_file(tmp_path, ROW)))
    C.record_tidal(tmp_path, g, own, {})
    (tmp_path / "shore_cuts.json").write_text(json.dumps({"rule": C.RULE, "runs": []}))
    sea = box(1_002_000, 500_000, 1_002_500, 500_500)
    (tmp_path / "graph.pkl").write_bytes(pickle.dumps(g))
    (tmp_path / "waterbody_polys.pkl").write_bytes(pickle.dumps(
        {"lake:1": box(1_000_000, 500_000, 1_000_500, 500_500), "lake:2": sea}))
    (tmp_path / "geometries.pkl").write_bytes(pickle.dumps(
        {"lake:2": LineString([(1_002_000, 500_010), (1_002_500, 500_010)])}))
    (tmp_path / "registry.json").write_text(json.dumps({"items": []}))
    (tmp_path / "section_handles.txt").write_text("lake:1\nlake:2\n77:0\n88:0\n")
    out = tmp_path / "layers"
    out.mkdir()
    pieces, geoms = tidal_pieces(tmp_path), []
    assert pieces == frozenset({"lake:2"})
    export_streams(tmp_path, out, reaches=None, route_zooms={}, tidal=pieces, tidal_geoms=geoms)
    counts = export_waterbodies(tmp_path, out, route_zooms={}, tidal=pieces, tidal_geoms=geoms)
    assert counts == {"lake": 1}
    lakes = [orjson.loads(x) for x in (out / "lake.geojsonl").read_bytes().splitlines()]
    assert [f["properties"]["section_id"] for f in lakes] == [1]
    # the polygon alone joins the area: the strip along the lake's route would reach 15 m onto the shore
    assert [x.equals(sea) for x in area_features(None, geoms)] == [True]


def test_a_lagoon_that_was_part_of_a_river_goes_to_the_sea_and_the_river_keeps_its_water_above(tmp_path):
    """Wyclees Lagoon: the line runs from the sea (0-26 m) through the lagoon and on as a river (300-600 m)."""
    g = _g()
    g.nodes["77:0"] = replace(g.nodes["77:0"], display_name="A River")
    g.nodes["77:1"] = replace(g.nodes["77:0"], node_id="77:1", down_m=300, up_m=600, length_m=300)
    row = {**ROW, "part_of": "A River", "lines": [{"blk": "77", "to_m": 299.5}]}
    river = _item("river", ["77:0", "lake:2", "77:1"], "stream")
    river = replace(river, name="A River")
    reg = {**_reg(), "river": river}
    rows = S.load(_file(tmp_path, row))
    assert S.owners(g, reg, rows) == {"lake:2": "sea:2", "77:0": "sea:2"}
    # not without the row's own word, not from another water, and not when the river would lose all of its water
    with pytest.raises(SystemExit, match="77:0 .a bay. has a name, 'A River'"):
        S.owners(g, reg, {"2": {k: v for k, v in rows["2"].items() if k != "part_of"}})
    other = replace(river, id="other", name="B River")
    with pytest.raises(SystemExit, match="a water item holds .*'other'"):
        S.owners(g, {**_reg(), "other": other}, rows)
    with pytest.raises(SystemExit, match="a water item holds .*'river'"):
        S.owners(g, reg, {"2": {**row, "lines": ["77"]}})


def test_each_lagoon_that_was_part_of_a_river_has_a_cut_that_names_the_end_of_the_river():
    """Without the cut the page of the Docee River ends at "a river polygon": the fold drops the lagoon's own edge."""
    curated = under_test.curated().waters
    named = {(s["anchor"]["wbk"], s["label"]) for w in json.loads(Path(curated.cuts).read_text())["waterbodies"]
             for s in w["splits"] if s["anchor"]["type"] == "lake" and s["anchor"].get("edge") == "inlet"}
    rows = [r for r in S.load(curated.sea_shapes).values() if r.get("part_of")]
    assert rows
    assert [r["place"] for r in rows if not any(w == r["wbk"] and r["place"].startswith(n) for w, n in named)] == []


def test_a_polygon_that_is_no_water_is_left_out_and_one_on_a_creek_or_gone_is_refused():
    rows = {"9": {**ROW, "wbk": "9", "place": "a pool"}}
    assert W.leave_out({"1", "8", "9"}, _g(), rows) == {"1", "8"}
    with pytest.raises(SystemExit) as e:
        W.leave_out({"1", "8"}, _g(), rows)
    assert str(e.value) == "not water: 9 (a pool) is not in the source: re-read waters/not_water.json"
    assert W.leave_out({"1", "8"}, _g(), rows, strict=False) == {"1", "8"}
    with pytest.raises(SystemExit) as e:
        W.leave_out({"1", "2"}, _g(), {"2": {**ROW, "place": "a pool"}})
    assert str(e.value) == ("not water: lake:2 (a pool) has a name or a stream line through it: only a nameless polygon that "
                            "stands alone is left out here")
    g = _g()
    g.nodes["88:0"] = replace(g.nodes["88:0"], member_wbks=("5",))       # a wetland the creek runs through: no node of its own
    with pytest.raises(SystemExit, match="lake:5 .a marsh. has a name or a stream line through it"):
        W.leave_out({"1", "5"}, g, {"5": {**ROW, "place": "a marsh"}})


def test_the_real_list_of_no_water_reads():
    cur = under_test.curated()
    rows = S.load(cur.waters.not_water, W.FORMAT, "not water")
    assert [r["place"] for r in rows.values()] == ["Kitsilano Pool, Vancouver", "Houses in Tsawwassen, Delta",
                                                   "A port yard near Prince Rupert",
                                                   "Heal Lake, the Hartland landfill near Victoria"]
    assert not set(rows) & set(S.load(cur.waters.sea_shapes))


def test_the_real_atlas_build_leaves_it_out(tmp_path, monkeypatch):
    """The build's own call: a nameless lake of the invented world that stands alone, listed as no water."""
    from pipeline.tools import mini_release as M
    tree = tmp_path / "curated"
    shutil.copytree(M.CURATED_TREE, tree)
    monkeypatch.setattr(M, "CURATED_TREE", tree)

    def built(name):
        M.build(tmp_path / name, stop_after="atlas")
        at = tmp_path / name / "atlas"
        reg = json.loads((at / "registry.json").read_text())
        return (pickle.loads((at / "graph.pkl").read_bytes()), set(pickle.loads((at / "waterbody_polys.pkl").read_bytes())),
                {s for i in reg["items"] for s in i["section_ids"]})
    g, polys, held = built("a")
    joined = {x for e in g.edges for x in (e.from_node, e.to_node)}
    lake = min(n.node_id for n in g.nodes.values()
               if n.kind == NodeKind.lake and not n.display_name and n.node_id not in joined)
    wbk = lake.split(":")[1]
    assert lake in polys and lake in held
    (tree / "waters" / "not_water.json").write_text(json.dumps({"format": W.FORMAT, "shapes": [{**ROW, "wbk": wbk}]}))
    g2, polys2, held2 = built("b")
    assert set(g.nodes) - set(g2.nodes) == {lake} and polys - polys2 == {lake} and held - held2 == {lake}
    assert not (set(g2.nodes) - set(g.nodes) or polys2 - polys or held2 - held)


def _fid(blk, wbk):
    from types import SimpleNamespace
    return SimpleNamespace(blk=blk, wbk=wbk)


def test_a_lake_that_is_gone_gives_its_line_back_to_the_creek_it_names():
    rows = {"5": {**ROW, "wbk": "5", "place": "a drained lake", "creek": "77"}, "6": {**ROW, "wbk": "6", "creek": "1"}}
    fids, kind = [_fid("77", ""), _fid("77", "5"), _fid("88", "1")], {"1": "lake", "5": "lake"}     # lake 6 is not in this box
    assert W.to_creek(fids, kind, rows) == {"5": 1}
    assert [f.wbk for f in fids] == ["", "", "1"] and kind == {"1": "lake"}
    for through, said in (([_fid("77", "5"), _fid("88", "5")], "77, 88"), ([], "none")):
        with pytest.raises(SystemExit, match=f"5 .a drained lake.: its row names creek 77, the lines through it are of {said}"):
            W.to_creek(through, {"5": "lake"}, rows)
    kind = {"5": "lake"}                                                    # a test box that holds the lake and not its line
    assert W.to_creek([], kind, rows, strict=False) == {} and kind == {"5": "lake"}


def test_a_lake_that_is_gone_keeps_no_curated_name():
    with pytest.raises(SystemExit, match="9 .a pool. still has a name in waters/name_variants.json: take it off there"):
        W.leave_out({"1", "9"}, _g(), {"9": {**ROW, "wbk": "9", "place": "a pool"}}, named=["9"])


def test_the_real_atlas_build_runs_the_creek_on_through_a_lake_that_is_gone(tmp_path, monkeypatch):
    """The build's own call: Mock Creek gets a nameless lake on it, listed as gone; the creek is then one piece again."""
    from pipeline.tools import mini_release as M
    world = M.load_world()
    creek = next(s for s in world["streams"] if s["blk"] == 900000003)
    creek["breaks"] = [1000, 1200]
    creek["waterbodies"] = [{"wbk": 800000099, "from": 1000, "to": 1200, "edge_type": 1200}]
    world["waterbodies"].append({"wbk": 800000099, "layer": "lakes", "gnis_id": None, "name": None, "wsc": None, "box": [11000, 3900, 11200, 4100]})
    monkeypatch.setattr(M, "load_world", lambda *_a: world)
    tree = tmp_path / "curated"
    shutil.copytree(M.CURATED_TREE, tree)
    monkeypatch.setattr(M, "CURATED_TREE", tree)

    def built(name):
        M.build(tmp_path / name, stop_after="atlas")
        at = tmp_path / name / "atlas"
        reg = json.loads((at / "registry.json").read_text())
        g = pickle.loads((at / "graph.pkl").read_bytes())
        here = {n: round(v.length_m) for n, v in g.nodes.items() if v.blk == "900000003" or v.wbk == "800000099"}
        return here, {(e.from_node, e.to_node) for e in g.edges}, set(pickle.loads((at / "waterbody_polys.pkl").read_bytes())), json.dumps(reg)
    here, _edges, polys, reg = built("a")
    assert set(here) == {"900000003:0", "lake:800000099", "900000003:1200", "900000003:1500"} and "lake:800000099" in polys and "800000099" in reg
    (tree / "waters" / "not_water.json").write_text(json.dumps({"format": W.FORMAT, "shapes": [
        {**ROW, "wbk": "800000099", "creek": "900000003"}]}))
    here, edges, polys, reg = built("b")
    assert here == {"900000003:0": 1500, "900000003:1500": 1500}            # whole again, but for the cut at 1,500 m the world has
    assert {a for a, _b in edges} >= set(here)                              # and it still joins its creek
    assert "lake:800000099" not in polys and "800000099" not in reg
    names = tree / "waters" / "name_variants.json"
    doc = json.loads(names.read_text())
    (doc if isinstance(doc, list) else doc["entries"]).append({"target": {"wbks": ["800000099"]}, "names": [{"name": "Gone Lake", "source": "override"}]})
    names.write_text(json.dumps(doc))
    with pytest.raises(SystemExit):
        built("c")
    assert "still has a name in waters/name_variants.json" in (tmp_path / "c" / "logs" / "atlas.log").read_text()


def test_the_real_atlas_build_writes_it_in_its_tidal_record(tmp_path, monkeypatch):
    """The build's own call: the invented world with its first nameless lake listed as the sea."""
    from pipeline.tools import mini_release as M
    tree = tmp_path / "curated"
    shutil.copytree(M.CURATED_TREE, tree)
    monkeypatch.setattr(M, "CURATED_TREE", tree)
    M.build(tmp_path / "a", stop_after="atlas")
    atlas = tmp_path / "a" / "atlas"
    before = C.read_record(atlas)
    lake = min(n.node_id for n in pickle.loads((atlas / "graph.pkl").read_bytes()).nodes.values()
               if n.kind == NodeKind.lake and not n.display_name)
    wbk = lake.split(":")[1]
    (tree / "waters" / "sea_shapes.json").write_text(json.dumps({"format": S.FORMAT, "shapes": [{**ROW, "wbk": wbk}]}))
    M.build(tmp_path / "b", stop_after="atlas")
    atlas = tmp_path / "b" / "atlas"
    assert C.read_record(atlas) == {**before, lake: f"sea:{wbk}"}
    assert pickle.loads((atlas / "graph.pkl").read_bytes()).nodes[lake].tidal == f"sea:{wbk}"


def test_a_shape_that_is_gone_named_or_held_by_a_water_stops_the_build(tmp_path):
    from dataclasses import replace
    shapes = S.load(_file(tmp_path, ROW))
    g = _g()
    del g.nodes["lake:2"]
    with pytest.raises(SystemExit, match="is not in the graph"):
        S.owners(g, _reg(), shapes)
    assert S.owners(g, _reg(), shapes, strict=False) == {}                   # a test box holds few shapes
    g = _g()
    g.nodes["lake:2"] = replace(g.nodes["lake:2"], display_name="Real Lake")
    with pytest.raises(SystemExit, match="only a nameless shape"):
        S.owners(g, _reg(), shapes)
    with pytest.raises(SystemExit, match="its page would lose this water"):
        S.owners(_g(), dict(_reg(), **{"gnis:9": _item("gnis:9", ["88:0", "lake:2"], "stream")}), shapes)


def test_a_row_without_its_evidence_or_the_owners_words_is_refused(tmp_path):
    for k in S.REQUIRED[1:]:
        with pytest.raises(SystemExit, match=f"has no {k}"):
            S.load(_file(tmp_path, {**ROW, k: ""}))
    with pytest.raises(SystemExit, match="twice"):
        S.load(_file(tmp_path, ROW, ROW))
    with pytest.raises(SystemExit, match="is format"):
        S.load(_file(tmp_path, ROW, fmt="x"))
    with pytest.raises(SystemExit, match="is missing"):
        S.load(tmp_path / "none.json")


def test_the_real_list_is_shapes_of_the_sea_each_with_what_speaks_against_it():
    rows = S.load(under_test.curated().waters.sea_shapes)
    assert [r["place"] for r in rows.values()] == [
        "False Creek at David Lam Park, Vancouver",
        "The Swy-a-Lana lagoon, a man-made sea pool in Maffeo Sutton Park, Nanaimo",
        "A hollow on a wave-washed rock off northwest Vancouver Island",
        "Wyclees Lagoon, Smith Inlet", "Elizabeth Lagoon, Fish Egg Inlet"]
    assert all(r["against"] and len(r["evidence"]) >= 2 for r in rows.values())
    # a big lagoon is never put here without the owner's own answer to it, on its own card
    assert {r["place"]: r["owner"].split()[0] for r in rows.values() if r["area_ha"] >= 2} == {
        "Wyclees Lagoon, Smith Inlet": "q-words-110", "Elizabeth Lagoon, Fish Egg Inlet": "q-words-111"}
    # Docee River ends at the lagoon's shore: the 344 m from Long Lake (above mark 6,682.52 m) stay a river
    assert [(r["part_of"], r["lines"]) for r in rows.values() if r.get("part_of")] == [
        ("Docee River", [{"blk": "360877652", "to_m": 6682.52}])]
