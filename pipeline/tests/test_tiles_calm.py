"""T1241: a side channel bound like its river is hidden only below the zoom its OWN magnitude is first drawn at (the
ladder's rung), at most z12 (`tiles/calm.py`), and the bundle proves each one answers like its river (`bundle/calm.py`).

Built data: a tiny atlas (graph, geometries, registry, handles, region homes) and a tiny reach run written by the reach
run's own writer, through the real tile writer (`export.export_streams`); a bundle from the real schema."""
from __future__ import annotations

import gzip
import json
import pickle
import sqlite3

import pytest

from pipeline.atlas.reach.io import write_rule_sections
from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode
from pipeline.common.section_handles import FILENAME
from pipeline.deliver.bundle import calm as BC
from pipeline.deliver.bundle.build import SCHEMA
from pipeline.deliver.tiles import calm as C
from pipeline.deliver.tiles import export

#: the tiny world, mouth to source: M1 -> M2 -> M3 the river (main flow 1250); side-channel loops beside it
#:   A + S  one run: A 1350 loops M1 -> M2 (magnitude 40, like the river), S a magnitude-1 connector A -> M2; the
#:          river's own code and rules -> calm: S (drawn from z10 with its run) is hidden below its own rung (z12),
#:          A (magnitude 40: z10) keeps its zoom
#:   SX  1350, the river's code, one rule of its own     -> kept (bound otherwise)
#:   N   1350, the river's code, its own named water     -> kept (its own name)
#:   W   1350, ANOTHER code (no river of its own code)   -> kept (no river to answer like)
#:   SD  1350 + SE 1100, one run; SE bound with its DFO place, SD without -> the whole run kept
LOOPS = {"S": ("A", "M2"), "SX": ("M2", "M3"), "N": ("M1", "M2"), "W": ("M2", "M3"), "SD": ("M1", "SE"),
         "SE": ("SD", "M3")}
RIVER = ("M1", "M2", "M3")


#: the tiny world's corpus: every rule the reach run binds, as the corpus prints it (`own_closures` reads the rules)
def _corpus(extra_rules: dict | None = None) -> dict:
    def rule(rid, **kw):
        return {"rule_id": rid, "type": "retention_limit", "take": 2, "may_target": True, "species": ["RB"], **kw}
    z = {"entry_id": "z6:streams", "rules": [rule("r1")]}
    w = {"entry_id": "r6:skeena", "rules": [rule("r1"), rule("r9"), rule("r4"), rule("r5")]}
    out = {"z6:streams": z, "r6:skeena": w}
    for (eid, rid), r in (extra_rules or {}).items():
        out.setdefault(eid, {"entry_id": eid, "rules": []})["rules"] = \
            [x for x in out[eid]["rules"] if x["rule_id"] != rid] + [{"rule_id": rid, **r}]
    return out


#: a full closure ("No fishing", every game fish) over a whole region, and the same over one water
REGION_CLOSURE = {"type": "retention_limit", "take": 0, "may_target": False, "species": ["ALL_GAME_FISH"],
                  "extents": [{"op": "within", "area_id": "area:region:6", "feature_types": ["stream"]}]}
WATER_CLOSURE = {"type": "retention_limit", "take": 0, "may_target": False, "species": ["ALL_GAME_FISH"],
                 "extents": [{"op": "whole", "item_id": "gnis:1"}]}


_CORPUS: dict = {}


@pytest.fixture(autouse=True)
def _tiny_corpus(request, monkeypatch):
    """`own_closures` reads the corpus the reach run was cut from: here, the tiny world's (`_world` sets it). Never for
    a test over the built data, which reads the real one."""
    if request.node.get_closest_marker("needs_tiles"):
        return
    from pipeline.regs.parsing import io as corpus_io
    monkeypatch.setattr(corpus_io, "read_all_entries", lambda *a, **k: _CORPUS["c"])


def _world(tmp_path, *, extra: dict | None = None, areas: dict | None = None,
           extra_rules: dict | None = None, dfo_closed: tuple = (), mags: dict | None = None,
           more: tuple = (), more_edges: tuple = (), creeks: dict | None = None):
    """`mags`: {node: FWA magnitude} over the defaults (40 everywhere, S 1). `more`: extra nodes (id, edge type, wsc),
    `more_edges`: extra (from, to) flows. `creeks`: {node: item id} for a node that is ANOTHER water (a creek)."""
    build, reach = tmp_path / "atlas", tmp_path / "reach"
    build.mkdir()
    reach.mkdir()

    mag = {"S": 1, **(mags or {})}

    def n(nid, et, wsc="100-1"):
        return StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid, edge_types=(et,), stream_order=6,
                          stream_magnitude=mag.get(nid, 40), mus=("6-9",), wsc=wsc,   # 40: first drawn at z10
                          in_areas=(areas or {}).get(nid, ()))

    g = StreamGraph()
    nodes = [n(x, "1250") for x in RIVER] + [n("S", "1350"), n("SX", "1350"), n("N", "1350"), n("W", "1350", "200-2"),
                                            n("SD", "1350"), n("SE", "1100"), n("A", "1350")] + [n(*m) for m in more]
    for x in nodes:
        g.nodes[x.node_id] = x
    pairs = [("M1", "M2"), ("M2", "M3"), ("M1", "A"), ("A", "M2")]
    for c, (a, b) in LOOPS.items():
        pairs += [(a, c), (c, b)]
    pairs += list(more_edges)
    for a, b in pairs:
        g.edges.append(FlowEdge(from_node=a, to_node=b, at_measure=0.0))
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    from shapely.geometry import LineString
    x0, y0 = 1_250_000, 600_000
    order = list(g.nodes)
    geoms = {k: LineString([(x0 + 40 * i, y0), (x0 + 40 * i + 500, y0 + 500)]) for i, k in enumerate(order)}
    (build / "graph.pkl").write_bytes(pickle.dumps(g))
    (build / "geometries.pkl").write_bytes(pickle.dumps(geoms))
    (build / "waterbody_polys.pkl").write_bytes(pickle.dumps({}))
    (build / FILENAME).write_text("\n".join(order) + "\n", encoding="utf-8")
    (build / "region_home.json").write_text("{}\n", encoding="utf-8")
    river = [x for x in order if x != "N" and x not in (creeks or {})]
    (build / "registry.json").write_text(json.dumps({"items": [
        {"id": "gnis:1", "kind": "stream", "name": "Skeena River", "section_ids": river},
        {"id": "gnis:2", "kind": "stream", "name": "Lorne Channel", "section_ids": ["N"]}] + [
        {"id": i, "kind": "stream", "name": f"Creek {c}", "section_ids": [c]} for c, i in (creeks or {}).items()]}))
    rows = [("z6:streams", "r1", s, "reach") for s in order] + [("r6:skeena", "r1", s, "reach") for s in order]
    rows += [("r6:skeena", "r9", "SX", "reach")]
    for k, v in (extra or {}).items():
        rows += [(k[0], k[1], s, "reach") for s in v]
    write_rule_sections(reach / "rule_section.jsonl.gz", sorted(rows))
    for t in ("licensing_section", "licensing_carried", "steelhead_presence", "tidal", "outside_bc"):
        (reach / f"{t}.jsonl").write_text("", encoding="utf-8")
    with gzip.open(reach / "dfo_salmon.jsonl.gz", "wt", encoding="utf-8") as fh:
        fh.write(json.dumps({"location_id": "4:skeena:whole", "outcome": "bound",
                             "sections": list(RIVER) + ["S", "SX", "N", "SE", "A"] + [m[0] for m in more]}) + "\n")
        if dfo_closed:
            fh.write(json.dumps({"location_id": "4:skeena#closed:abc", "outcome": "bound",
                                 "closure": {"key": "abc", "kind": "stretch", "state": "placed"},
                                 "sections": list(dfo_closed)}) + "\n")
    from pipeline.regs.parsing import io as corpus_io
    corpus = _corpus(extra_rules)
    for k in (extra or {}):
        corpus.setdefault(k[0], {"entry_id": k[0], "rules": []})
        if not any(r["rule_id"] == k[1] for r in corpus[k[0]]["rules"]):
            corpus[k[0]]["rules"].append({"rule_id": k[1], "type": "retention_limit", "take": 1, "species": ["RB"]})
    _CORPUS["c"] = corpus
    (reach / "report.json").write_text(json.dumps({"digest": "0123456789abcdef", "entry_digests": {
        e: corpus_io.entry_digest(v) for e, v in corpus.items()}}), encoding="utf-8")
    return build, reach, order


def _export(tmp_path, build, reach):
    out = tmp_path / "layers"
    out.mkdir()
    export.export_streams(build, out, reaches=reach)
    zoom = {}
    for line in (out / "stream.geojsonl").read_text().splitlines():
        f = json.loads(line)
        zoom[f["properties"]["section_id"]] = f["tippecanoe"]["minzoom"]
    return out, zoom


def _short(build, zoom, order) -> list[tuple[str, int]]:
    """(line, zoom) for every line drawn at a zoom where none of the pieces it flows into is: a creek (or a channel)
    left ending short of the water it joins. `zoom`: {handle: first zoom}; handles are line numbers of `order`."""
    g = pickle.loads((build / "graph.pkl").read_bytes())
    z = {s: zoom[i + 1] for i, s in enumerate(order)}
    out = []
    for s in order:
        downs = [g.edges[i].to_node for i in g.down_adj.get(s, ())]
        out += [(s, k) for k in range(4, 14) if downs and z[s] <= k and not any(z[d] <= k for d in downs)]
    return out


def test_the_constant_is_z12():
    """The owner's zoom (water option C: "not drawn until z12"); a mutation of it fails here."""
    assert C.CALM_FROM_ZOOM == 12


def test_a_channel_bound_like_its_river_hides_below_its_own_rung_and_every_other_one_keeps_its_zoom(tmp_path):
    """S (magnitude 1) was drawn from z10 only because its run's A is (magnitude 40): it now draws from z12, the rung
    of its own magnitude capped at z12; A, as big as the river, keeps z10."""
    build, reach, order = _world(tmp_path)
    out, zoom = _export(tmp_path, build, reach)
    h = {s: i + 1 for i, s in enumerate(order)}                      # handles: line numbers
    assert {s: zoom[h[s]] for s in order} == {"M1": 10, "M2": 10, "M3": 10, "S": 12, "SX": 10, "N": 10, "W": 10,
                                               "SD": 10, "SE": 10, "A": 10}
    assert _short(build, zoom, order) == []
    got = json.loads((out / C.CALM_FILE).read_text())
    assert got["from_zoom"] == 12 and got["reach_digest"] == "0123456789abcdef"
    assert (got["by_magnitude"], got["creeks_short"], got["filled_back"], got["braid_breaks"],
            got["lakes_without_a_drawn_outlet"]) == (True, 0, 0, [], [])
    assert got["pieces"] == [[h["S"], h["M1"], 10]]                    # S, the river piece it answers like, its zoom


def test_the_magnitude_rule_is_on_and_reads_the_one_ladder():
    """(Owner 2026-11-28: "This should be handled auto matically if you use magnitude to drop pieces since the braid
    will have the magnitude of the feeder stream too") A calm piece hides only below the rung of its OWN magnitude
    (`ladder.zoom_for_magnitude`, the one ladder), at most `CALM_FROM_ZOOM`, never earlier than it was drawn. A
    mutation of the switch or of the formula fails here."""
    from pipeline.deliver.tiles import ladder
    assert C.HIDE_BY_OWN_MAGNITUDE is True
    for z in range(4, 14):
        for m in (None, 0, 1, 4, 5, 9, 10, 19, 20, 49, 50, 99, 100, 249, 250, 999, 1000, 4999, 5000, 20000, 80000):
            assert C.calm_zoom(z, m) == max(z, min(C.CALM_FROM_ZOOM, ladder.zoom_for_magnitude(m))), (z, m)


def test_a_calm_run_as_big_as_its_river_keeps_its_zoom(tmp_path):
    """S as big as A (magnitude 40, z10): nothing in the run is under its rung, nothing hides."""
    build, reach, order = _world(tmp_path, mags={"S": 40})
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []
    assert zoom[order.index("S") + 1] == 10


def test_with_the_magnitude_switch_off_the_whole_calm_run_hides(tmp_path, monkeypatch):
    """As first built (before the owner's magnitude rule): every calm piece drawn before z12 hides, A too."""
    monkeypatch.setattr(C, "HIDE_BY_OWN_MAGNITUDE", False)
    build, reach, order = _world(tmp_path)
    out, zoom = _export(tmp_path, build, reach)
    assert (zoom[order.index("S") + 1], zoom[order.index("A") + 1]) == (12, 12)


@pytest.mark.parametrize("creek_mag, s_zoom", [(3, 12), (15, 11), (25, 10)])
def test_a_creek_fed_channel_is_drawn_at_every_zoom_its_creek_is(tmp_path, creek_mag, s_zoom):
    """The owner's premise: the braid below a creek's mouth carries the creek's magnitude (FWA: the creek's headwaters
    plus the channel's own), so it is under no rung the creek is drawn at. Creek C (another water) flows into S:
    S is drawn from its own rung (capped at z12) and no line ever ends short of drawn water."""
    build, reach, order = _world(tmp_path, mags={"C": creek_mag, "S": creek_mag + 1}, more=(("C", "1000", "100-1-7"),),
                                 more_edges=(("C", "S"),), creeks={"C": "gnis:3"})
    out, zoom = _export(tmp_path, build, reach)
    assert zoom[order.index("S") + 1] == s_zoom
    assert zoom[order.index("C") + 1] >= s_zoom
    assert _short(build, zoom, order) == []


def test_a_big_river_joining_a_magnitude_1_connector_too_is_not_left_short(tmp_path):
    """FWA's exception (258 of 25,909 mouths, 2026-11-28): a big tributary also touches a magnitude-1 connector of the
    braid (the Fort Nelson River on a Liard side piece: 76,575 against 1). Its own line joins the main stem, so the
    connector hides below z12 and the tributary still meets drawn water at every zoom."""
    big = {"M1": 6000, "M2": 6000, "M3": 6000, "A": 6000, "F": 5000}
    build, reach, order = _world(tmp_path, mags=big, more=(("F", "1000", "100-1-9"),),
                                 more_edges=(("F", "M2"), ("F", "S")), creeks={"F": "gnis:4"})
    out, zoom = _export(tmp_path, build, reach)
    h = {s: i + 1 for i, s in enumerate(order)}
    assert (zoom[h["F"]], zoom[h["A"]], zoom[h["S"]]) == (5, 5, 12)
    assert [p[0] for p in json.loads((out / C.CALM_FILE).read_text())["pieces"]] == [h["S"]]
    assert _short(build, zoom, order) == []


def test_a_river_whose_only_way_on_is_a_magnitude_1_braid_piece_is_drawn_back_by_the_hole_filling(tmp_path):
    """The Taleomey River (2026-11-28): its main line R0 flows on only through a magnitude-1 braid piece Y, then Z
    (magnitude 100) into the river below. The rule raises Y to z12; the hole filling (`fill_zooms`, run after it, as
    before) draws Y back at its run's zoom, so the river does not stop short; Y is not listed as hidden."""
    river = {"M1": 200, "M2": 200, "M3": 200, "R0": 200, "Y": 1, "Z": 100}
    build, reach, order = _world(tmp_path, mags=river,
                                 more=(("R0", "1250"), ("Y", "1100"), ("Z", "1100")),
                                 more_edges=(("R0", "Y"), ("Y", "Z"), ("Z", "M1")))
    out, zoom = _export(tmp_path, build, reach)
    h = {s: i + 1 for i, s in enumerate(order)}
    assert (zoom[h["R0"]], zoom[h["Y"]], zoom[h["Z"]]) == (8, 8, 8)
    got = json.loads((out / C.CALM_FILE).read_text())
    assert h["Y"] not in [p[0] for p in got["pieces"]]
    assert got["filled_back"] == 1                                  # Y WAS raised (calm), then the filling drew it back
    assert _short(build, zoom, order) == []


def test_a_creek_whose_only_way_on_is_a_hidden_piece_fails_the_build(tmp_path):
    """THE BUILD GUARD (second review of the magnitude rule): the owner's premise fails at 258 FWA mouths, so "no creek
    left short" is enforced, not assumed. F (another water, magnitude 5000) flows ONLY into S (magnitude 1, raised to
    z12): F would end in mid-air at z5-z11, and the tiles refuse, naming F, S and the zoom."""
    big = {"M1": 6000, "M2": 6000, "M3": 6000, "A": 6000, "F": 5000}
    build, reach, order = _world(tmp_path, mags=big, more=(("F", "1000", "100-1-9"),), more_edges=(("F", "S"),),
                                 creeks={"F": "gnis:4"})
    out = tmp_path / "layers"
    out.mkdir()
    with pytest.raises(SystemExit, match=r"1 line\(s\) left ending short .*: F \(\d+\) on S \(\d+\) at z5"):
        export.export_streams(build, out, reaches=reach)


def _flows(*pairs):
    g = StreamGraph()
    for nid in {x for p in pairs for x in p}:
        g.nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid)
    for a, b in pairs:
        g.edges.append(FlowEdge(from_node=a, to_node=b, at_measure=0.0))
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g


def test_the_short_ends_are_found_and_side_pieces_lakes_and_wetlands_handled():
    """`calm.short_ends`, H a calm piece raised from z8 to z12:
      C  a creek drawn from z9 flowing only into H                  -> short (the tiles refuse it)
      K  a side piece drawn from z10 flowing only into H            -> a break, "ends" (reported)
      J  a side piece drawn from z10 fed only by H                  -> a break, "starts" (reported)
      L  a LAKE drawn from z7 (no line) draining only through H     -> reported as a lake without a drawn outlet
      D  a creek flowing into H and into WETLAND W drawn from z9    -> not short (it ends in drawn water)
      R  the river, drawn from z6, fed by H and J                   -> nothing"""
    g = _flows(("C", "H"), ("K", "H"), ("L", "H"), ("D", "H"), ("D", "W"), ("H", "J"), ("H", "R"), ("J", "R"))
    line = {"C": 9, "K": 10, "H": 12, "J": 10, "R": 6, "D": 9}
    water = {**line, "L": 7, "W": 9}
    short, breaks, lakes = C.short_ends(g, {"H": 8}, line.get, water.get, {"K", "H", "J"}.__contains__)
    assert short == [("C", "H", 9)]
    assert breaks == [("J", "H", 10, "starts"), ("K", "H", 10, "ends")]
    assert lakes == [("L", "H", 8)]


@pytest.mark.parametrize("where, z", [("line", 9), ("poly", 8), ("lake", 7), ("link", 6), ("polygon", 10)])
def test_water_at_counts_every_kind_of_drawn_water(where, z):
    """`export.calm_water_at`: a piece below a creek is drawn water from its line, a stream's own polygon, a lake, the
    lake's link or any other drawn waterbody (a wetland); each branch alone, and the earliest when several hold."""
    maps = {k: {} for k in ("line", "poly", "lake", "link", "polygon")}
    maps[where]["X"] = z
    at = export.calm_water_at(maps["line"], maps["poly"], maps["lake"], maps["link"], maps["polygon"].get)
    assert (at("X"), at("Y")) == (z, None)
    both = export.calm_water_at({"X": 11}, {}, {"X": 7}, {"X": 9}, lambda s: 8)
    assert both("X") == 7


def test_the_sidecar_carries_the_guard_s_count_and_refuses_a_list_from_before_it(tmp_path, monkeypatch):
    """`atlas.meta.json` says `calm_creeks_short` from `calm.json`; a list cut by code from before the guard (no
    `creeks_short`) is refused by name, not a KeyError."""
    from pipeline.common import section_handles
    from pipeline.deliver.tiles import __main__ as T
    monkeypatch.setattr(section_handles, "digest_for", lambda b: "0123456789abcdef")
    monkeypatch.setattr(section_handles, "registry_digest_for", lambda b: "fedcba9876543210")
    (tmp_path / "t" / "layers").mkdir(parents=True)
    (tmp_path / "t" / "layers" / C.CALM_FILE).write_text(json.dumps({"pieces": [[1, 2, 10]], "creeks_short": 0}))
    T._write_sidecar(tmp_path / "atlas", tmp_path / "t", None)
    meta = json.loads((tmp_path / "t" / "atlas.meta.json").read_text())
    assert (meta["calm"], meta["calm_creeks_short"]) == (1, 0)
    (tmp_path / "t" / "layers" / C.CALM_FILE).write_text(json.dumps({"pieces": [[1, 2, 10]]}))
    with pytest.raises(SystemExit, match="from before the T1241 guard"):
        T._write_sidecar(tmp_path / "atlas", tmp_path / "t", None)


def test_one_rule_more_on_the_river_keeps_the_channel(tmp_path):
    """A rule on the river and not on its channel (an area the channel lies outside, a stretch end placed differently
    on the braid): the channel keeps its zoom."""
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "r4"): ["M1", "M2", "M3", "SX", "N", "W", "SD", "SE"]})
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []
    assert zoom[order.index("S") + 1] == 10


def test_a_run_with_a_river_on_both_sides_is_kept_unless_every_river_piece_is_bound_alike(tmp_path):
    """A loop leaving above a cut and rejoining below it touches two river pieces bound differently: kept."""
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "r5"): ["M2", "M3", "SX"]})
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []      # S joins M1 (no r5) and M2 (r5)


@pytest.mark.parametrize("area, calm", [
    ("area:park:kitselas_canyon_park", True),                       # a park reaches the answer only by its rules
    ("area:restricted_land_access:dnd_range", False),               # no-access land: the map's fourth colour
    ("area:national_parks:pacific_rim", False),                     # a province-wide requirement stops there
    ("area:permit_land_access:ten_mile_point", False),              # permit land: the page's banner
    ("Hamber Prov. Park boundary", False),                          # a split's own label: cannot be told apart
])
def test_an_area_only_the_channel_lies_in_keeps_it_when_it_reaches_the_answer_without_a_rule(tmp_path, area, calm):
    build, reach, order = _world(tmp_path, areas={"S": (area,)})
    out, zoom = _export(tmp_path, build, reach)
    assert bool(json.loads((out / C.CALM_FILE).read_text())["pieces"]) is calm
    assert zoom[order.index("S") + 1] == (12 if calm else 10)


def test_the_area_kinds_the_tiles_hold_are_pinned():
    """Dropping one (permit land, no-access land, national parks) fails here: each is a kind a piece's answer or the map's
    colour reads without a rule binding (`calm.ANSWER_AREA_KINDS`)."""
    assert C.ANSWER_AREA_KINDS == ("national_parks", "restricted_land_access", "permit_land_access")


def test_the_bundle_build_runs_the_proof():
    """Removing the `bundle.calm.check` call from the bundle build (or moving it before the parts exist) fails here."""
    import importlib
    import inspect
    src = inspect.getsource(importlib.import_module("pipeline.deliver.bundle.build").build)
    assert "_calm.check(" in src and "reaches=_reaches" in src
    assert src.index("_derived.write(") < src.index("_calm.check(")


def test_the_refusal_names_the_command_for_each_path():
    assert "--force tiles --hold-latest, then rerun the release" in BC.REBUILD_TILES
    assert "in a plain build: python -m pipeline build --force tiles" in BC.REBUILD_TILES


def test_a_channel_whose_river_is_drawn_only_later_keeps_its_zoom(tmp_path):
    """(Second review) S's run draws from z10 but its river pieces only from z13: hidden, nothing would be drawn there
    at z10-z12. S keeps z10; with a river drawn from z10 it hides (the first test)."""
    build, reach, order = _world(tmp_path)
    g = pickle.loads((build / "graph.pkl").read_bytes())
    import dataclasses
    for m in RIVER:
        g.nodes[m] = dataclasses.replace(g.nodes[m], stream_magnitude=1)  # magnitude 1: first drawn at z13
    (build / "graph.pkl").write_bytes(pickle.dumps(g))
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []
    assert zoom[order.index("S") + 1] == 10


def test_the_own_closure_rule_is_on():
    """The ticket's Work ("a channel that carries ... a closure ... is kept at every zoom"); a mutation fails here."""
    assert C.KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE is True
    assert C.REGION_WIDE_AREA_KINDS == ("region", "mu_group", "basin")


@pytest.mark.parametrize("closure, calm", [
    (REGION_CLOSURE, True),                    # a region's spring stream closure: every stream carries it, S hides
    (WATER_CLOSURE, False),                    # the Skeena's own closure: S is drawn at every zoom
    ({**REGION_CLOSURE, "extents": [{"op": "within", "area_kind": "ecological_reserves"}]}, False),   # a reserve's
    ({**REGION_CLOSURE, "extents": [{"op": "within", "area_id": "area:park:kitselas"}]}, False),      # a park's
    ({**WATER_CLOSURE, "may_target": True}, True),                     # catch and release: no closure
    ({**WATER_CLOSURE, "within": "100 m of the falls"}, True),         # a partial closure is not a full one
])
def test_a_channel_carrying_its_own_closure_is_drawn_at_every_zoom(tmp_path, closure, calm):
    """The river and its channel S are bound alike, by one full closure: a region-wide one singles nothing out (S
    hides); one of a water, a reserve or a park is S's own closure (S stays, listed as kept)."""
    on = ["M1", "M2", "M3", "S", "SX", "N", "W", "SD", "SE", "A"]
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "rc"): on}, extra_rules={("r6:skeena", "rc"): closure})
    out, zoom = _export(tmp_path, build, reach)
    got = json.loads((out / C.CALM_FILE).read_text())
    h = order.index("S") + 1
    assert ([p[0] for p in got["pieces"]] == [h]) is calm
    assert got["kept_own_closure"] == ([] if calm else [[h, 10]])   # A (magnitude 40, z10) the keep does not change
    assert zoom[h] == (12 if calm else 10)


def test_a_closed_dfo_place_on_the_channel_keeps_it(tmp_path):
    build, reach, order = _world(tmp_path, dfo_closed=("S", "M1", "M2", "M3"))
    out, zoom = _export(tmp_path, build, reach)
    assert json.loads((out / C.CALM_FILE).read_text())["pieces"] == []


def test_with_the_switch_off_a_channel_with_its_own_closure_hides(tmp_path, monkeypatch):
    monkeypatch.setattr(C, "KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE", False)
    on = ["M1", "M2", "M3", "S", "SX", "N", "W", "SD", "SE", "A"]
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "rc"): on},
                                 extra_rules={("r6:skeena", "rc"): WATER_CLOSURE})
    out, zoom = _export(tmp_path, build, reach)
    assert [p[0] for p in json.loads((out / C.CALM_FILE).read_text())["pieces"]] == [order.index("S") + 1]


def test_an_entry_the_reach_run_was_not_cut_from_is_refused(tmp_path):
    build, reach, order = _world(tmp_path)
    _CORPUS["c"]["r6:skeena"]["rules"][0]["take"] = 1                 # the corpus moved after the run
    out = tmp_path / "layers"
    out.mkdir()
    with pytest.raises(SystemExit, match="not the entry the reach run"):
        export.export_streams(build, out, reaches=reach)


def test_the_bundle_refuses_a_hidden_piece_that_carries_its_own_closure_in_its_reach_run(tmp_path):
    """A data release gave a hidden channel its own closure after its tiles were cut: the bundle, built on the new reach
    run, refuses the old tiles (and names the fix, `test_the_check_names_the_fix`)."""
    on = ["M1", "M2", "M3", "S", "SX", "N", "W", "SD", "SE", "A"]
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "rc"): on},
                                 extra_rules={("r6:skeena", "rc"): WATER_CLOSURE})
    h = {i + 1: s for i, s in enumerate(order)}
    bad = BC.own_closure_problems([(order.index("S") + 1, 1, 10)], reach, h)
    assert len(bad) == 1 and "own closure" in bad[0]
    (tmp_path / "b").mkdir()
    build, reach, order = _world(tmp_path / "b", extra={("r6:skeena", "rc"): on},
                                 extra_rules={("r6:skeena", "rc"): REGION_CLOSURE})
    assert BC.own_closure_problems([(order.index("S") + 1, 1, 10)], reach, h) == []


def test_no_reach_run_raises_nothing_and_writes_no_list(tmp_path):
    build, reach, order = _world(tmp_path)
    out = tmp_path / "layers"
    out.mkdir()
    export.export_streams(build, out, reaches=None)
    assert not (out / C.CALM_FILE).exists()


def test_a_reach_run_with_no_report_is_refused(tmp_path):
    build, reach, order = _world(tmp_path)
    (reach / "report.json").unlink()
    out = tmp_path / "layers"
    out.mkdir()
    with pytest.raises(SystemExit, match="report.json is missing"):
        export.export_streams(build, out, reaches=reach)


# ----------------------------------------------------------------------------------------------------- the bundle side

def _bundle(tmp_path):
    db = sqlite3.connect(tmp_path / "bundle.sqlite")
    db.executescript(SCHEMA.read_text())
    return db


def _two(db, *, chain_b=7, part_b=0, key_b=None, noaccess_b=None):
    """Sections 1 (a side channel) and 2 (its river), one water: what the bundle wrote for each."""
    db.execute("INSERT INTO item (ord, item_id, name, kind) VALUES (1, 'gnis:1', 'Skeena River', 'stream')")
    db.execute("INSERT INTO rule_key (key_ix, set_id, steelhead_water, steelhead_rules, kind, sections, rep_sid) "
               "VALUES (0, 5, 0, 0, 'stream', 2, 1), (1, 6, 0, 0, 'stream', 1, 2)")
    for ix in (0, 1):
        db.execute("INSERT INTO part (ord, part_ix, set_id, key_ix, province_except, steelhead_water, steelhead_rules, "
                   "home_regions, tidal, sections, rep_sid) VALUES (1, ?, 5, 0, '', 0, 0, '', 0, 1, ?)", (ix, ix + 1))
    db.execute("INSERT INTO part_section (ord, sid, part_ix) VALUES (1, 1, 0), (1, 2, ?)", (part_b,))
    db.execute("INSERT INTO section_ruleset (sid, set_id, key_ix) VALUES (1, 5, 0), (2, ?, ?)",
               (5 if key_b is None else 6, 0 if key_b is None else key_b))
    db.execute("INSERT INTO salmon_section (sid, chain) VALUES (1, 7), (2, ?)", (chain_b,))
    if noaccess_b is not None:
        db.execute("INSERT INTO section_no_access (sid, permille) VALUES (2, ?)", (noaccess_b,))


def test_the_bundle_passes_a_channel_answering_like_its_river(tmp_path):
    db = _bundle(tmp_path)
    _two(db)
    assert BC.problems(db, [(1, 2, 10)]) == []


@pytest.mark.parametrize("kw, field", [
    (dict(chain_b=8), "DFO chain"),                  # the salmon chain differs
    (dict(part_b=1), "part"),                        # another part of the water
    (dict(key_b=1), "reader key"),                   # another reader key (every fish, day and gear answered apart)
    (dict(noaccess_b=900), "no access"),             # the river mostly inside no-access land, the channel not
])
def test_the_bundle_refuses_a_channel_answering_otherwise(tmp_path, kw, field):
    db = _bundle(tmp_path)
    _two(db, **kw)
    bad = BC.problems(db, [(1, 2, 10)])
    assert len(bad) == 1 and field in bad[0], bad


def test_the_bundle_refuses_a_piece_it_does_not_hold(tmp_path):
    db = _bundle(tmp_path)
    _two(db)
    assert "different atlases" in BC.problems(db, [(1, 99, 10)])[0]


def test_tiles_that_say_they_raised_pieces_must_carry_the_list(tmp_path):
    (tmp_path / "layers").mkdir()
    (tmp_path / "atlas.meta.json").write_text(json.dumps({"calm": 3}))
    with pytest.raises(SystemExit, match="calm.json is missing"):
        BC.load(tmp_path)
    (tmp_path / "atlas.meta.json").write_text(json.dumps({}))
    assert BC.load(tmp_path) == ([], None)                             # tiles from before T1241 raised nothing


def test_the_check_names_the_fix(tmp_path):
    db = _bundle(tmp_path)
    _two(db, chain_b=8)
    (tmp_path / "layers").mkdir()
    (tmp_path / "atlas.meta.json").write_text(json.dumps({"calm": 1}))
    (tmp_path / "layers" / C.CALM_FILE).write_text(json.dumps({"from_zoom": 12, "reach_digest": "a", "pieces": [[1, 2, 10]]}))
    with pytest.raises(SystemExit, match="python -m pipeline build --force tiles"):
        BC.check(db, tmp_path, reach_digest="b")


# ------------------------------------------------------------------------------------------------- over the built data

def _built(request):
    from pipeline.tests import under_test
    tiles = under_test.tile_layers(request).parent         # the tile set whose layers are under test (UI_EXPORT_TILES)
    meta = json.loads((tiles / "atlas.meta.json").read_text(encoding="utf-8"))
    if "calm" not in meta:
        pytest.fail(f"the tiles under test ({tiles}) predate T1241 (no `calm` in atlas.meta.json) — rebuild them: "
                    "python -m pipeline build --force tiles", pytrace=False)
    pieces, cut_from = BC.load(tiles)
    calm = json.loads((tiles / "layers" / C.CALM_FILE).read_text(encoding="utf-8"))
    if calm.get("by_magnitude") is not True:
        pytest.fail(f"the tiles under test ({tiles}) predate the magnitude rule (no `by_magnitude` in "
                    f"layers/{C.CALM_FILE}) — rebuild them: python -m pipeline build --force tiles", pytrace=False)
    return tiles, pieces, cut_from


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
def test_no_side_channel_the_tiles_hide_below_z12_answers_otherwise_than_its_river(request):
    """THE ACCEPTANCE, OVER THE BUNDLE: every piece the tiles draw only later carries its river piece's whole answer
    key in the bundle under test (`bundle.calm.problems`: part, reader key, licensing, DFO chain, province exceptions,
    tidal, outside, no access, note, home)."""
    from pipeline.tests import under_test
    _, pieces, _ = _built(request)
    assert pieces, ("the tiles raised no piece: the calm rule found nothing to hide (632 lines at z11 simulated on the "
                    "11-28 baseline)")
    db = sqlite3.connect(f"file:{under_test.bundle(request)}?mode=ro", uri=True)
    assert BC.problems(db, pieces) == []


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
def test_no_hidden_side_channel_is_closed_on_a_day_its_river_is_not(request):
    """THE SAME OVER THE VERDICTS' OWN PROJECTION (the status index the map colours by, every day of the year): a hidden
    piece reads its river piece's status on every day — closed with it, open with it, never closed alone."""
    from pipeline.deliver.status_index import Index
    from pipeline.tests import under_test
    _, pieces, _ = _built(request)
    idx = Index(under_test.status_index(request).read_bytes())
    prof = lambda s: idx.profiles[idx.sections[s]] if s in idx.sections else None     # noqa: E731 (None: base all year)
    bad = [(s, r) for s, r, _z in pieces if prof(s) != prof(r)]
    assert bad == [], f"{len(bad)} hidden piece(s) answer otherwise than their river on some day, e.g. {bad[:5]}"


@pytest.mark.needs_tiles
@pytest.mark.needs_bundle
@pytest.mark.needs_reach_run
@pytest.mark.needs_atlas
def test_no_hidden_side_channel_carries_its_own_closure(request):
    """THE TICKET'S WORK LINE, OVER THE DATA: no piece the tiles hide is bound by its own full closure (a water's, an
    area's) or a closed DFO place in the reach run the bundle under test was built from."""
    from pipeline.common.section_handles import read as read_handles
    from pipeline.tests import under_test
    _, pieces, _ = _built(request)
    db = sqlite3.connect(f"file:{under_test.bundle(request)}?mode=ro", uri=True)
    run = dict(db.execute("SELECT k, v FROM meta"))["reach_run"]
    handles_of = {h: s for s, h in read_handles(under_test.atlas(request))[1].items()}
    assert BC.own_closure_problems(pieces, under_test.reach_run_named(run, request), handles_of) == []


@pytest.mark.needs_tiles
def test_the_tiles_left_no_creek_short_of_the_water_it_joins(request):
    """THE GUARD'S COUNT, OVER THE DATA: the tile build refuses any line left ending short by a hidden piece
    (`export._calm_short_ends`); the tiles under test say so in their sidecar and their list."""
    tiles, _pieces, _ = _built(request)
    meta = json.loads((tiles / "atlas.meta.json").read_text(encoding="utf-8"))
    assert meta["calm_creeks_short"] == 0
    assert json.loads((tiles / "layers" / C.CALM_FILE).read_text(encoding="utf-8"))["creeks_short"] == 0


@pytest.mark.needs_tiles
def test_every_listed_piece_was_drawn_before_z12_and_now_is_not(request):
    """The list is what the raise did: each piece's zoom before was under z12 (else nothing was hidden)."""
    _, pieces, _ = _built(request)
    assert all(z < C.CALM_FROM_ZOOM for _s, _r, z in pieces)
    assert len({s for s, _r, _z in pieces}) == len(pieces)


def _build_runs(tmp_path, monkeypatch, *runs):
    """A build manifest whose runs are `runs` ([(started, status)]), oldest first."""
    import json
    from pipeline import build as B
    monkeypatch.setattr(B, "MANIFEST", tmp_path / "build-manifest.json")
    B.MANIFEST.write_text(json.dumps({"stages": {}, "runs": [{"started": a, "status": b} for a, b in runs]}))


def test_a_failed_release_build_quotes_the_failed_stage_s_last_lines(tmp_path, monkeypatch):
    """(Second review; T1276 nit) The release's Stop carries the refusal's own lines (its command), from the log of the
    stage the build names as failed, even when a stage still running wrote later (`--jobs` > 1)."""
    import os
    import time
    from pipeline import build as B
    from pipeline import release as R
    monkeypatch.setattr(B, "MANIFEST", tmp_path / "build-manifest.json")
    assert "no stage log" in R.failed_stage_tail()
    _build_runs(tmp_path, monkeypatch, ("2026-11-28T05:00", "failed at deliver: SystemExit: calm: 1 side-channel"))
    run = tmp_path / "build-logs" / "2026-11-28T0500"
    run.mkdir(parents=True)
    (run / "deliver.log").write_text("bundle\ncalm: 1 side-channel piece(s) ...\n" + BC.REBUILD_TILES + "\n")
    (run / "tiles.log").write_text("tiles still running\n")
    os.utime(run / "deliver.log", (time.time() - 60, time.time() - 60))       # the running stage wrote last
    got = R.failed_stage_tail()
    assert "deliver.log" in got and "--force tiles --hold-latest, then rerun the release" in got
    assert "still running" not in got


def test_a_jobs_1_failure_never_quotes_an_older_run_s_log(tmp_path, monkeypatch):
    """(T1276 nit) With `--jobs 1` the stages write no log of their own: an older run's log is never quoted."""
    from pipeline import release as R
    _build_runs(tmp_path, monkeypatch, ("2026-11-27T05:00", "failed at deliver: SystemExit: old"),
                ("2026-11-28T05:00", "failed at deliver: SystemExit: new"))
    old = tmp_path / "build-logs" / "2026-11-27T0500"
    old.mkdir(parents=True)
    (old / "deliver.log").write_text("an older run's refusal\n")
    got = R.failed_stage_tail()
    assert "older run" not in got and "wrote no log of its own" in got
    _build_runs(tmp_path, monkeypatch, ("2026-11-28T05:00", "ok"))
    assert "names no failed stage" in R.failed_stage_tail()


def test_a_build_refused_before_its_run_never_quotes_the_last_run_s_log(tmp_path, monkeypatch):
    """(Review) a build refused up front (before it records a run) leaves the last run an older failed one: its log is
    never quoted as this failure."""
    from pipeline import release as R
    _build_runs(tmp_path, monkeypatch, ("2026-11-28T05:00", "failed at deliver: SystemExit: old"))
    run = tmp_path / "build-logs" / "2026-11-28T0500"
    run.mkdir(parents=True)
    (run / "deliver.log").write_text("an older run's refusal\n")
    last = R.last_build_run()
    got = R.failed_stage_tail(before=last)
    assert "older run" not in got and "recorded no run of its own" in got
    assert "older run" in R.failed_stage_tail(before=None)       # a run this build recorded is still quoted


def test_a_failed_build_is_quoted_past_the_twentieth_recorded_run(tmp_path, monkeypatch):
    """(T1714, ops-7) the manifest keeps the newest 20 runs, so counting them said "recorded no run of its own" for every
    failed build from the 21st on."""
    from pipeline import build as B
    from pipeline import release as R
    _build_runs(tmp_path, monkeypatch, *[(f"2026-11-{d:02d}T05:00", "ok") for d in range(1, 21)])
    before, n = R.last_build_run(), len(B.load_manifest()["runs"])
    _build_runs(tmp_path, monkeypatch, *[(f"2026-11-{d:02d}T05:00", "ok") for d in range(2, 21)],
                ("2026-11-28T05:00", "failed at deliver: SystemExit: new"))
    assert len(B.load_manifest()["runs"]) == n == 20
    run = tmp_path / "build-logs" / "2026-11-28T0500"
    run.mkdir(parents=True)
    (run / "deliver.log").write_text("this run's own refusal\n")
    assert "this run's own refusal" in R.failed_stage_tail(before=before)


def test_one_read_of_the_bindings_gives_what_each_read_gave(tmp_path):
    """(T1530) `rule_hits` read once (for a superset) and handed to `signatures` and `own_closures` gives what each
    reading the run itself gives."""
    import pickle
    on = ["M1", "M2", "M3", "S", "SX", "N", "W", "SD", "SE", "A"]
    build, reach, order = _world(tmp_path, extra={("r6:skeena", "rc"): on},
                                 extra_rules={("r6:skeena", "rc"): WATER_CLOSURE})
    g = pickle.loads((build / "graph.pkl").read_bytes())
    corpus = _CORPUS["c"]
    every = set(order)
    hits = C.rule_hits(reach, every)
    for wanted in (every, {"S", "SX"}, {"N"}, {"M1", "A", "nowhere"}, set()):
        assert C.signatures(reach, build, g, wanted, hits=hits) == C.signatures(reach, build, g, wanted)
        assert C.own_closures(reach, wanted, corpus, hits=hits) == C.own_closures(reach, wanted, corpus)
