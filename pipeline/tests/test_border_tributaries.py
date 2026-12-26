"""T1240, Snehumption Creek (RULINGS T22): a stream that leaves B.C. and joins a B.C. river past the border is that
river's tributary (`tributaries.A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY`).

FWA draws Snehumption's main line only to the border: its lowest piece (a 14 m sliver outside B.C.) starts at measure
1,553.9 and flows nowhere; it meets the Similkameen in Washington. Its side channel reaches the Similkameen at the
border, so the channel took the Similkameen's tributary rows and the 17 km main line did not. Toy graphs only."""
from __future__ import annotations

import dataclasses

import pytest

from pipeline.atlas.graph import tributaries as T
from pipeline.tests.test_reach_tributaries import _g, _n

SIM, SNEH = "300-432687-380566", "300-432687-380566-173428"


def _p(nid, *, order, wsc, lo, hi, out=False):
    return dataclasses.replace(_n(nid, order=order), wsc=wsc, down_m=lo, up_m=hi, length_m=hi - lo, out_of_bc=out)


def _world(*, parent_code=SIM, stream_from=1553.9):
    """The Similkameen P (FWA code 300-432687-380566): its lowest B.C. piece P:44751 and P:60000 above, five direct tributaries
    on P:60000 for the line length (100 km). Snehumption S (its code's group 173428: 17.3 km from P's mouth, below P's
    drawn line):
    S:1553 outside B.C. flowing nowhere, S:1567 above it, a creek C into S:1567, and its side channel K from S:1567
    into P:44751 at the border."""
    nodes = [_p("P:44751", order=6, wsc=SIM, lo=44751.0, hi=60000.0),
             _p("P:60000", order=6, wsc=SIM, lo=60000.0, hi=100000.0),
             _p("S:1553", order=4, wsc=SNEH, lo=stream_from, hi=1567.9, out=True),
             _p("S:1567", order=4, wsc=SNEH, lo=1567.9, hi=17000.0),
             _p("C:0", order=2, wsc=SNEH + "-100000", lo=0.0, hi=3000.0),
             _p("K:0", order=1, wsc=SNEH, lo=0.0, hi=2900.0)]
    edges = [("P:60000", "P:44751", "continuation", 60000.0), ("S:1567", "S:1553", "continuation", 1567.9),
             ("C:0", "S:1567", "confluence", 5000.0), ("S:1567", "K:0", "confluence", 0.0),
             ("K:0", "P:44751", "confluence", 44760.0)]
    for i, m in enumerate((61000, 70000, 80000, 90000, 95000)):
        nid = f"T{i}:0"
        nodes.append(_p(nid, order=1, wsc=f"{SIM}-{int(m / 100000 * 1e6)}", lo=0.0, hi=500.0))
        edges.append((nid, "P:60000", "confluence", float(m)))
    g = _g(nodes, edges)
    if parent_code != SIM:
        for nid in ("P:44751", "P:60000"):
            g.nodes[nid] = dataclasses.replace(g.nodes[nid], wsc=parent_code)
    T._BORDER_MOUTHS[:] = [None, {}, frozenset()]
    return g


def test_border_mouths_finds_the_stream_fwa_draws_only_to_the_border():
    assert T.border_mouths(_world()) == {"P:44751": ("S:1553",)}


def test_the_rivers_whole_walk_takes_the_stream_that_joins_it_past_the_border():
    got = T.tributaries_of_reach(_world(), {"P:44751", "P:60000"})
    assert {"S:1553", "S:1567", "C:0", "K:0"} <= got


def test_mutation_pin_off_only_the_side_channel_is_reached(monkeypatch):
    monkeypatch.setattr(T, "A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY", False)
    got = T.tributaries_of_reach(_world(), {"P:44751", "P:60000"})
    assert "K:0" in got and not {"S:1553", "S:1567", "C:0"} & got


def test_a_stretch_above_the_attach_point_collects_nothing_past_the_border():
    got = T.tributaries_of_reach(_world(), {"P:60000"})
    assert not {"S:1553", "S:1567", "C:0", "K:0"} & got


def test_a_parent_the_graph_does_not_hold_takes_nothing():
    assert T.border_mouths(_world(parent_code="300-999999")) == {}


def test_a_stream_whose_mouth_fwa_draws_is_no_border_mouth():
    assert T.border_mouths(_world(stream_from=0.0)) == {}


# The owner's pick, 2026-11-28: "b but then have ticket for next release to check all other examples": ONLY the rivers of
# the curated list (`data/curated/waters/border_tributary_calls.json`: the Similkameen, and since 2026-12-23 the Flathead)
# take their feeders past the border. The same shape on the other rivers build B reached gains NOTHING (T1279 checks them). Codes are FWA's.
OTHERS = [("Okanagan River (the Similkameen's own receiving river; the list names the Similkameen, not the Okanagan)",
           "300-432687"),
          ("Taku River (Wilms Creek, Alaska)", "700"),
          ("Skagit River (Lightning Creek, into Ross Lake, Washington)", "970-106243"),
          ("Stikine River's Katete (Whipple Creek)", "600-043770"),
          ("Little Rancheria River (Big Creek, Yukon)", "200-692231-770914-177748"),
          ("Swift River (Plate Creek, Yukon)", "800-901317-630554")]


@pytest.mark.parametrize("name,code", OTHERS, ids=[n for n, _ in OTHERS])
def test_a_river_not_on_the_list_takes_no_feeder_past_the_border(name, code):
    g = _world()
    for nid in list(g.nodes):
        n = g.nodes[nid]
        g.nodes[nid] = dataclasses.replace(n, wsc=n.wsc.replace(SIM, code, 1))
    T._BORDER_MOUTHS[:] = [None, {}, frozenset()]
    assert T.border_mouths(g) == {}
    assert not {"S:1553", "S:1567", "C:0"} & T.tributaries_of_reach(g, {"P:44751", "P:60000"})


FLATHEAD = "300-602565-854327-993941-902282-132363"


def test_the_list_names_the_two_rivers_by_their_codes():
    from pipeline.atlas.reach import border_rivers as BR
    assert BR.load() == frozenset({SIM, FLATHEAD})


def _flathead():
    """The same shape under the Flathead's code (Sage Creek, whose FWA line ends at the border, joins it in Montana)."""
    g = _world()
    for nid in list(g.nodes):
        n = g.nodes[nid]
        g.nodes[nid] = dataclasses.replace(n, wsc=n.wsc.replace(SIM, FLATHEAD, 1))
    T._BORDER_MOUTHS[:] = [None, {}, frozenset()]
    return g


def test_the_flatheads_tributaries_row_reaches_a_creek_that_joins_it_in_montana():
    """T1800 (owner 2026-12-23: "make sure these are handled using proper tributary methods"): the row's own four rules, by
    the real reach builder. MUTATION: with the rule off, the creek past the border is not reached."""
    from pipeline.tests.test_t1660_t1664_stop_at_the_lake import _build, _item, _raw
    entry = _raw("r4:flathead_river_s_tributaries@4-1")
    river = {"gnis:19843": _item("gnis:19843", ("P:44751", "P:60000"))}
    assert [r["rule_id"] for r in entry["rules"]] == [f"flathead_river_s_tributaries.r{n}" for n in (1, 2, 3, 4)]
    creeks = ["K:0", "T0:0", "T1:0", "T2:0", "T3:0", "T4:0"]
    for rule in entry["rules"]:
        assert _build(entry, rule, _flathead(), river) == ["C:0", "K:0", "S:1553", "S:1567", *creeks[1:]]
    with pytest.MonkeyPatch.context() as m:
        m.setattr(T, "A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY", False)
        for rule in entry["rules"]:
            assert _build(entry, rule, _flathead(), river) == creeks


def test_a_stream_joining_a_similkameen_feeder_past_the_border_is_in_too():
    """A stream joining a Similkameen feeder past the border (Peeve Creek's feeder, its parent the Pasayten side): the
    parent lies below the listed code."""
    g = _world(parent_code=SIM + "-801407")
    T._BORDER_MOUTHS[:] = [None, {}, frozenset()]
    for nid in list(g.nodes):
        n = g.nodes[nid]
        if nid.startswith("S:") or nid.startswith("C:") or nid.startswith("K:"):
            g.nodes[nid] = dataclasses.replace(n, wsc=n.wsc.replace(SNEH, SIM + "-801407-321001", 1))
    assert ("S:1553",) in T.border_mouths(g).values()


def test_a_line_that_ends_just_inside_the_provinces_outline_still_leaves_bc():
    """T1800: North Kintla Creek's drawn end lies inside the outline, so no piece of it is `out_of_bc`. MUTATION: asking for
    `out_of_bc` again finds no border mouth."""
    g = _flathead()
    g.nodes["S:1553"] = dataclasses.replace(g.nodes["S:1553"], out_of_bc=False)
    assert T.border_mouths(g) == {"P:44751": ("S:1553",)}


def test_a_stream_whose_parent_runs_wholly_outside_bc_joins_the_listed_river_at_that_parents_place():
    """T1800: North Kintla Creek (FWA ...-763055-807370) joins Kintla Creek (...-763055), which has no line in B.C., and that joins the
    Flathead. MUTATION: with no listed river above it, the climb never starts."""
    def under(river):
        g = _world(parent_code=river)
        for nid in list(g.nodes):
            n = g.nodes[nid]
            if nid[0] in "SCK":
                g.nodes[nid] = dataclasses.replace(n, wsc=n.wsc.replace(SNEH, river + "-173428-807370", 1))
        T._BORDER_MOUTHS[:] = [None, {}, frozenset()]
        return g
    assert T.border_mouths(under(FLATHEAD)) == {"P:44751": ("S:1553",)}
    assert {"S:1553", "S:1567", "C:0"} <= T.tributaries_of_reach(under(FLATHEAD), {"P:44751", "P:60000"})
    assert T.border_mouths(under("970-106243")) == {}


def test_mutation_an_empty_list_takes_nothing(monkeypatch, tmp_path):
    import json
    f = tmp_path / "b.json"
    doc = json.loads(open(_curated_file()).read())
    doc["rivers"] = []
    f.write_text(json.dumps(doc))
    from pipeline.atlas.reach import border_rivers as BR
    monkeypatch.setattr(BR, "load", lambda path=None: BR._load(str(f), f.stat().st_mtime))
    assert T.border_mouths(_world()) == {}


def test_the_list_refuses_an_unknown_field_and_a_codeless_river(tmp_path):
    import json
    from pipeline.atlas.reach import border_rivers as BR
    doc = json.loads(open(_curated_file()).read())
    bad = dict(doc, rivers=[dict(doc["rivers"][0], colour="blue")])
    (tmp_path / "a.json").write_text(json.dumps(bad))
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        BR.load(tmp_path / "a.json")
    bad = dict(doc, rivers=[dict(doc["rivers"][0], wsc="")])
    (tmp_path / "b.json").write_text(json.dumps(bad))
    with pytest.raises(ValueError):
        BR.load(tmp_path / "b.json")
    bad = dict(doc, rivers=[dict(doc["rivers"][0], wsc="300-4326870-38")])     # not FWA's form: would match nothing
    (tmp_path / "c.json").write_text(json.dumps(bad))
    with pytest.raises(ValueError, match="not an FWA watershed code"):
        BR.load(tmp_path / "c.json")


def test_a_list_changed_within_a_process_gives_new_mouths(monkeypatch, tmp_path):
    """The mouths are cached per graph AND per list: a list changed in the same process is read again."""
    import json
    from pipeline.atlas.reach import border_rivers as BR
    g = _world()
    assert T.border_mouths(g) == {"P:44751": ("S:1553",)}
    f = tmp_path / "e.json"
    doc = json.loads(open(_curated_file()).read())
    doc["rivers"] = []
    f.write_text(json.dumps(doc))
    monkeypatch.setattr(BR, "load", lambda path=None: BR._load(str(f), f.stat().st_mtime))
    assert T.border_mouths(g) == {}


def _curated_file():
    from pipeline.tests import under_test
    return under_test.curated().waters.border_tributary_calls
